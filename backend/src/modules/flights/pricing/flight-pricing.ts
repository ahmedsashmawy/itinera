import {
  ADULT_MIN_AGE_YEARS,
  CHILD_MIN_AGE_YEARS,
  INFANT_FARE_PERCENT,
  MAX_PASSENGERS,
  type PassengerType,
} from '../flight-vocabulary';
import { AppError } from '../../../common/errors/app-error';

/**
 * FLT-12, FLT-19, FLT-21: the fare model. Pure arithmetic over snapshotted
 * integers, no database and no clock, so it is unit-testable on its own
 * (`docs/plan/P4.md` 6).
 *
 * Money is integer minor units throughout (`api-conventions.md` 2). Nothing
 * here multiplies by 100: the stored cabin price is already the minor amount,
 * and the per-currency exponent belongs to P1's currency table, not to fares.
 */

/** The airline's terms as written on the segment's baggage snapshot. */
export interface BaggageTerms {
  freeBags: number;
  maxBagKg: number;
  extraBagPriceMinor: number;
  maxExtraBags: number;
}

export interface ExtraBagRequest {
  weightKg: number;
}

export interface PassengerFareRequest {
  passengerType: PassengerType;
  extraBags?: ExtraBagRequest[];
}

export interface FareRequest {
  priceMinor: number;
  baggage: BaggageTerms;
}

const ISO_CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Adults and children pay the cabin fare; an infant pays 10% and occupies no
 * seat (FLT-12). The result is rounded to the nearest minor unit, so a fare of
 * 19,999 becomes 2,000 rather than a fractional amount.
 */
export function fareMinorFor(cabinPriceMinor: number, passengerType: PassengerType): number {
  if (!Number.isInteger(cabinPriceMinor) || cabinPriceMinor < 0) {
    throw validationError('priceMinor', 'must be a non-negative integer of minor units');
  }
  if (passengerType !== 'infant') {
    return cabinPriceMinor;
  }
  return Math.round((cabinPriceMinor * INFANT_FARE_PERCENT) / 100);
}

/** An infant occupies no seat, so it takes no inventory (FLT-12, FLT-22). */
export function seatsFor(passengerType: PassengerType): 0 | 1 {
  return passengerType === 'infant' ? 0 : 1;
}

/** The number of seats a hold must reserve for these passengers. */
export function seatCountFor(passengers: readonly PassengerFareRequest[]): number {
  return passengers.reduce((total, passenger) => total + seatsFor(passenger.passengerType), 0);
}

/**
 * FLT-08: each extra bag is charged at the airline's price, and may weigh up to
 * the cabin's free allowance. The caps are the airline's, not the client's.
 */
export function extraBagFeeMinor(
  extraBags: readonly ExtraBagRequest[],
  terms: BaggageTerms,
): number {
  if (extraBags.length > terms.maxExtraBags) {
    throw validationError(
      'extraBags',
      `must not exceed ${terms.maxExtraBags} per passenger`,
    );
  }
  for (const bag of extraBags) {
    if (!Number.isInteger(bag.weightKg) || bag.weightKg < 1 || bag.weightKg > terms.maxBagKg) {
      throw validationError('extraBags.weightKg', `must be between 1 and ${terms.maxBagKg}`);
    }
  }
  return extraBags.length * terms.extraBagPriceMinor;
}

/** One passenger on one segment: seat fare plus their extra baggage. */
export function passengerTotalMinor(
  cabinPriceMinor: number,
  passenger: PassengerFareRequest,
  terms: BaggageTerms,
): number {
  return (
    fareMinorFor(cabinPriceMinor, passenger.passengerType) +
    extraBagFeeMinor(passenger.extraBags ?? [], terms)
  );
}

/** Every passenger on one segment. */
export function segmentTotalMinor(
  leg: FareRequest,
  passengers: readonly PassengerFareRequest[],
): number {
  return passengers.reduce(
    (total, passenger) => total + passengerTotalMinor(leg.priceMinor, passenger, leg.baggage),
    0,
  );
}

/**
 * The booking total. A round trip is one booking over two segments, so the same
 * passengers are charged the cabin fare of each leg (FLT-12).
 */
export function bookingTotalMinor(
  legs: readonly FareRequest[],
  passengers: readonly PassengerFareRequest[],
): number {
  return legs.reduce((total, leg) => total + segmentTotalMinor(leg, passengers), 0);
}

/** Whole years between a `YYYY-MM-DD` date of birth and a `YYYY-MM-DD` local date. */
export function ageYearsOn(dob: string, localDate: string): number {
  const birth = parseCalendarDate(dob, 'dob');
  const on = parseCalendarDate(localDate, 'localDate');

  let years = on.year - birth.year;
  const hadBirthday = on.month > birth.month || (on.month === birth.month && on.day >= birth.day);
  if (!hadBirthday) {
    years -= 1;
  }
  if (years < 0) {
    throw validationError('dob', 'must not be after the departure date');
  }
  return years;
}

/** FLT-12: adult 12+, child 2-11, infant under 2. */
export function passengerTypeForAge(ageYears: number): PassengerType {
  if (ageYears >= ADULT_MIN_AGE_YEARS) {
    return 'adult';
  }
  if (ageYears >= CHILD_MIN_AGE_YEARS) {
    return 'child';
  }
  return 'infant';
}

/** The type the passenger's date of birth implies on the departure's local date. */
export function passengerTypeOn(dob: string, localDepartureDate: string): PassengerType {
  return passengerTypeForAge(ageYearsOn(dob, localDepartureDate));
}

/**
 * FLT-12: at least one adult, no more infants than adults, and at most nine
 * passengers (the same cap the completion DTO's passenger list enforces).
 * Enforced at the hold, because the seat count it produces is what the
 * inventory reserves.
 */
export function validateComposition(types: readonly PassengerType[]): void {
  if (types.length === 0) {
    throw validationError('passengerCounts', 'must contain at least one passenger');
  }
  if (types.length > MAX_PASSENGERS) {
    throw validationError('passengerCounts', `must not exceed ${MAX_PASSENGERS} passengers`);
  }
  const adults = types.filter((type) => type === 'adult').length;
  const infants = types.filter((type) => type === 'infant').length;
  if (adults === 0) {
    throw validationError('passengerCounts', 'must contain at least one adult');
  }
  if (infants > adults) {
    throw validationError('passengerCounts', 'must not contain more infants than adults');
  }
}

/** Completion re-checks the type against the date of birth the passenger entered (FLT-19). */
export function assertPassengerTypeMatchesAge(
  passenger: { dob: string; passengerType: PassengerType },
  localDepartureDate: string,
): void {
  const expected = passengerTypeOn(passenger.dob, localDepartureDate);
  if (expected !== passenger.passengerType) {
    throw validationError(
      'passengerType',
      `must be ${expected} for a date of birth of ${passenger.dob} on ${localDepartureDate}`,
    );
  }
}

function parseCalendarDate(value: string, field: string): { year: number; month: number; day: number } {
  const match = ISO_CALENDAR_DATE.exec(value);
  if (!match) {
    throw validationError(field, 'must be a YYYY-MM-DD calendar date');
  }
  const [, year, month, day] = match;
  const date = { year: Number(year), month: Number(month), day: Number(day) };

  // `2000-02-31` matches the pattern but is not a date; without this check the
  // age arithmetic would silently use March 2nd.
  const probe = new Date(Date.UTC(date.year, date.month - 1, date.day));
  probe.setUTCFullYear(date.year);
  if (
    probe.getUTCFullYear() !== date.year ||
    probe.getUTCMonth() !== date.month - 1 ||
    probe.getUTCDate() !== date.day
  ) {
    throw validationError(field, 'must be a real calendar date');
  }
  return date;
}

/** AppError is the only error type a module raises (`docs/design/modules.md` 9). */
function validationError(field: string, issue: string): AppError {
  return new AppError('VALIDATION_FAILED', `${field} ${issue}.`, [{ field, issue }]);
}
