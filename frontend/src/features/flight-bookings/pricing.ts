import type {
  BaggageSnapshot,
  FareLeg,
  HoldSegment,
  PassengerCounts,
  PassengerFareRequest,
  PassengerType,
} from './types';

/**
 * A faithful mirror of `backend/src/modules/flights/pricing/flight-pricing.ts`.
 * The backend remains the authority; this copy only keeps the live estimate and
 * the inline validation in step with it so the traveler never sees a surprise.
 */

export const INFANT_FARE_PERCENT = 10;
export const MAX_PASSENGERS = 9;
export const ADULT_MIN_AGE_YEARS = 12;
export const CHILD_MIN_AGE_YEARS = 2;

const ISO_CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function fareMinorFor(cabinPriceMinor: number, passengerType: PassengerType): number {
  if (passengerType !== 'infant') return cabinPriceMinor;
  return Math.round((cabinPriceMinor * INFANT_FARE_PERCENT) / 100);
}

export function extraBagFeeMinor(
  extraBags: readonly { weightKg: number }[],
  terms: BaggageSnapshot,
): number {
  return extraBags.length * terms.extraBagPriceMinor;
}

export function passengerTotalMinor(
  cabinPriceMinor: number,
  passenger: PassengerFareRequest,
  terms: BaggageSnapshot,
): number {
  return (
    fareMinorFor(cabinPriceMinor, passenger.passengerType) +
    extraBagFeeMinor(passenger.extraBags ?? [], terms)
  );
}

export function segmentTotalMinor(
  leg: FareLeg,
  passengers: readonly PassengerFareRequest[],
): number {
  return passengers.reduce(
    (total, passenger) => total + passengerTotalMinor(leg.priceMinor, passenger, leg.baggage),
    0,
  );
}

export function bookingTotalMinor(
  legs: readonly FareLeg[],
  passengers: readonly PassengerFareRequest[],
): number {
  return legs.reduce((total, leg) => total + segmentTotalMinor(leg, passengers), 0);
}

/** Fare-only estimate before the hold returns each segment's baggage terms. */
export function estimateFareTotalMinor(
  legPrices: readonly number[],
  counts: PassengerCounts,
): number {
  const seats = counts.adults + counts.children;
  return legPrices.reduce(
    (total, price) =>
      total + seats * price + counts.infants * Math.round((price * INFANT_FARE_PERCENT) / 100),
    0,
  );
}

export function seatCountFor(counts: PassengerCounts): number {
  return counts.adults + counts.children;
}

export function expandCounts(counts: PassengerCounts): PassengerType[] {
  return [
    ...Array<PassengerType>(Math.max(0, counts.adults)).fill('adult'),
    ...Array<PassengerType>(Math.max(0, counts.children)).fill('child'),
    ...Array<PassengerType>(Math.max(0, counts.infants)).fill('infant'),
  ];
}

export function validateComposition(counts: PassengerCounts): string | null {
  const total = counts.adults + counts.children + counts.infants;
  if (total < 1) return 'Add at least one passenger.';
  if (total > MAX_PASSENGERS) return `A booking carries at most ${MAX_PASSENGERS} passengers.`;
  if (counts.adults < 1) return 'A booking needs at least one adult.';
  if (counts.infants > counts.adults) return 'Infants cannot outnumber adults.';
  return null;
}

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export function parseCalendarDate(value: string): CalendarDate | null {
  const match = ISO_CALENDAR_DATE.exec(value);
  if (!match) return null;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const probe = new Date(Date.UTC(date.year, date.month - 1, date.day));
  probe.setUTCFullYear(date.year);
  if (
    probe.getUTCFullYear() !== date.year ||
    probe.getUTCMonth() !== date.month - 1 ||
    probe.getUTCDate() !== date.day
  ) {
    return null;
  }
  return date;
}

export function ageYearsOn(dob: string, localDate: string): number | null {
  const birth = parseCalendarDate(dob);
  const on = parseCalendarDate(localDate);
  if (!birth || !on) return null;
  let years = on.year - birth.year;
  const hadBirthday =
    on.month > birth.month || (on.month === birth.month && on.day >= birth.day);
  if (!hadBirthday) years -= 1;
  return years < 0 ? null : years;
}

export function passengerTypeForAge(ageYears: number): PassengerType {
  if (ageYears >= ADULT_MIN_AGE_YEARS) return 'adult';
  if (ageYears >= CHILD_MIN_AGE_YEARS) return 'child';
  return 'infant';
}

export function expectedPassengerType(
  dob: string,
  localDepartureDate: string,
): PassengerType | null {
  const age = ageYearsOn(dob, localDepartureDate);
  return age === null ? null : passengerTypeForAge(age);
}

export function maxBagKgFor(segments: readonly HoldSegment[]): number {
  return segments.length === 0
    ? 0
    : Math.min(...segments.map((segment) => segment.baggage.maxBagKg));
}

export function maxExtraBagsFor(segments: readonly HoldSegment[]): number {
  return segments.length === 0
    ? 0
    : Math.min(10, ...segments.map((segment) => segment.baggage.maxExtraBags));
}

/** One fee per segment, in itinerary order; they may differ between airlines. */
export function extraBagPricesFor(segments: readonly HoldSegment[]): number[] {
  return segments.map((segment) => segment.baggage.extraBagPriceMinor);
}

export function freeBagsFor(segments: readonly HoldSegment[]): number {
  return segments.length === 0
    ? 0
    : Math.min(...segments.map((segment) => segment.baggage.freeBags));
}
