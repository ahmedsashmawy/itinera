import { AppError } from '../../common/errors/app-error';
import { CABIN_CLASSES, CabinClass } from '../../database/schemas/flight-catalog.schema';

/**
 * FLT-03 / FLT-04 pure rules. Keeping them here means the guard can be unit
 * tested without a database and the cron's one-minute lag has one constant.
 */

/** A departure closer than this is refused so the Departed sweep cannot race a booking. */
export const DEPARTURE_GUARD_MS = 60_000;

export function assertDistinctAirports(departure: string, arrival: string): void {
  if (departure === arrival) {
    throw new AppError('VALIDATION_FAILED', 'Departure and arrival airports must differ.', [
      { field: 'arrivalAirportId', issue: 'must differ from departureAirportId' },
    ]);
  }
}

/** Both instants are already UTC; the order is decided there, not by wall clocks. */
export function assertChronology(departureUtc: Date, arrivalUtc: Date, now: Date = new Date()): void {
  if (arrivalUtc.getTime() <= departureUtc.getTime()) {
    throw new AppError('VALIDATION_FAILED', 'Arrival must be after departure (compared in UTC).', [
      { field: 'arrivalLocal', issue: 'arrival must be after departure in UTC' },
    ]);
  }
  if (departureUtc.getTime() <= now.getTime() + DEPARTURE_GUARD_MS) {
    throw new AppError('VALIDATION_FAILED', 'Departure must be in the future.', [
      { field: 'departureLocal', issue: 'departure is too soon or in the past' },
    ]);
  }
}

export function durationMinutes(departureUtc: Date, arrivalUtc: Date): number {
  return Math.round((arrivalUtc.getTime() - departureUtc.getTime()) / 60_000);
}

/** FLT-04: only the fixed four classes, each at most once per flight. */
export function assertUniqueCabinClasses(classes: CabinClass[]): void {
  const allowed = new Set<string>(CABIN_CLASSES);
  const seen = new Set<string>();

  for (const cabinClass of classes) {
    if (!allowed.has(cabinClass)) {
      throw new AppError('VALIDATION_FAILED', 'Unknown cabin class.', [
        { field: 'cabinClass', issue: `${cabinClass} is not one of ${CABIN_CLASSES.join(', ')}` },
      ]);
    }
    if (seen.has(cabinClass)) {
      throw new AppError('DUPLICATE', 'That cabin class is already defined on this flight.', [
        { field: 'cabinClass', issue: 'one cabin per class per flight' },
      ]);
    }
    seen.add(cabinClass);
  }
}
