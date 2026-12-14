import type { BookingStatus } from '../common/enums/booking-status';
import type { TimezoneService } from '../common/timezone/timezone.service';
import { STATUSES_BY_GROUP, type BookingGroup } from './hotel-booking.constants';

/** The hotel facts the check-out moment depends on. */
export interface HotelClock {
  /** IANA zone, e.g. 'Africa/Cairo' (`data-model.md` 10). */
  timeZone: string;
  /**
   * 'HH:mm' from HTL-09, kept for callers that display it. Completion (HTL-23)
   * is date-based and does not read it.
   */
  checkOutTime?: string;
}

/**
 * HTL-23: "A Confirmed reservation becomes Completed once its check-out date
 * has passed." The date has passed when the hotel's local calendar date is
 * after it, i.e. from 00:00 on the following day in the hotel's zone. The
 * check-out time (HTL-09) is display and policy information only and does not
 * move completion earlier. The hotel's wall clock comes from GEN-06's
 * TimezoneService.
 */
export function hasCheckOutPassed(
  checkOut: string,
  clock: HotelClock,
  now: Date,
  timezone: TimezoneService,
): boolean {
  return timezone.dateInZone(now, clock.timeZone) > checkOut;
}

/** HTL-23: the completion job's predicate, and the lazy check before a review. */
export function isCompletable(
  booking: { status: BookingStatus; checkOut: string },
  clock: HotelClock,
  now: Date,
  timezone: TimezoneService,
): boolean {
  return booking.status === 'confirmed' && hasCheckOutPassed(booking.checkOut, clock, now, timezone);
}

/**
 * HTL-20 grouping (`PLAN.md` 6): Upcoming is Confirmed or Pending Payment that
 * has not checked out, Past is Completed or Expired, Cancelled is Cancelled.
 * A Confirmed stay whose check-out has passed but which the job has not
 * completed yet is shown as Past, so the one-minute job lag never shows a
 * finished stay as upcoming.
 */
export function groupOf(
  booking: { status: BookingStatus; checkOut: string },
  clock: HotelClock,
  now: Date,
  timezone: TimezoneService,
): BookingGroup {
  if (STATUSES_BY_GROUP.cancelled.includes(booking.status)) return 'cancelled';
  if (STATUSES_BY_GROUP.past.includes(booking.status)) return 'past';
  return hasCheckOutPassed(booking.checkOut, clock, now, timezone) ? 'past' : 'upcoming';
}

export function groupBookings<T extends { status: BookingStatus; checkOut: string }>(
  bookings: readonly T[],
  clockOf: (booking: T) => HotelClock,
  now: Date,
  timezone: TimezoneService,
): Record<BookingGroup, T[]> {
  const groups: Record<BookingGroup, T[]> = { upcoming: [], past: [], cancelled: [] };
  for (const booking of bookings) {
    groups[groupOf(booking, clockOf(booking), now, timezone)].push(booking);
  }
  return groups;
}
