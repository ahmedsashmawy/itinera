import type { BookingStatus } from '../common/enums/booking-status';
import type { TimezoneService } from '../common/timezone/timezone.service';
import { STATUSES_BY_GROUP, type BookingGroup } from './hotel-booking.constants';
import { HotelFailure } from './hotel-failure';

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The hotel facts the check-out moment depends on. */
export interface HotelClock {
  /** IANA zone, e.g. 'Africa/Cairo' (`data-model.md` 10). */
  timeZone: string;
  /**
   * 'HH:mm' from HTL-09. Pass the booking's `policySnapshot.checkOutTime` when it
   * has one, so a later policy edit does not move an existing stay's check-out.
   */
  checkOutTime?: string;
}

/**
 * HTL-23: check-out has passed in the hotel's zone. With a check-out time the
 * moment is that time on the check-out date; without one it is the start of
 * the following day (CLAUDE.md open question 3, default until the team decides).
 * The hotel's wall clock comes from GEN-06's TimezoneService; comparing local
 * 'YYYY-MM-DDTHH:mm' strings needs no conversion back to UTC.
 */
export function hasCheckOutPassed(
  checkOut: string,
  clock: HotelClock,
  now: Date,
  timezone: TimezoneService,
): boolean {
  if (clock.checkOutTime === undefined) {
    return timezone.dateInZone(now, clock.timeZone) > checkOut;
  }
  if (!HH_MM.test(clock.checkOutTime)) {
    throw HotelFailure.validation('checkOutTime', 'must be HH:mm');
  }
  const localMinute = timezone.format(now, clock.timeZone).slice(0, 16);
  return localMinute >= `${checkOut}T${clock.checkOutTime}`;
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
