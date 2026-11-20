import { expandNights as expandRange, isCalendarDate, nightCount } from '../../modules/hotels/date-ranges';

/**
 * P5's `date-ranges.ts` owns the calendar arithmetic and assumes valid dates: given
 * `2026-02-30` its `expandNights` returns `[]` and `nightCount` returns NaN. The
 * lane reads stored booking dates here, so a bad one must fail loudly instead of
 * releasing no nights or quoting a NaN refund.
 */
function assertCalendarDate(value: string): void {
  if (!isCalendarDate(value)) throw new Error(`Invalid calendar date: ${value}`);
}

/** The nights of a stay: check-in inclusive, check-out exclusive. */
export function expandNights(checkIn: string, checkOut: string): string[] {
  assertCalendarDate(checkIn);
  assertCalendarDate(checkOut);
  return expandRange(checkIn, checkOut);
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  assertCalendarDate(from);
  assertCalendarDate(to);
  return nightCount(from, to);
}
