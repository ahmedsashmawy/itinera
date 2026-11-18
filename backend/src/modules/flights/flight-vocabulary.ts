import type { BookingStatus } from '../../common/enums/booking-status';

/**
 * Flight booking vocabulary — the literals the flight lane stores and returns.
 *
 * Booking statuses are **not** here: GEN-11 owns one lifecycle enum and P1 keeps
 * it in `common/enums/booking-status`, so P4, P6 and P7 share one table. This
 * file holds only the literals that belong to the flight aggregate.
 *
 * `docs/api-conventions.md` 4 fixes enum values as snake_case on the wire, and
 * `docs/design/data-model.md` 9 stores the same values, so one set serves both.
 */

export const CABIN_CLASSES = ['economy', 'premium_economy', 'business', 'first'] as const;
export type CabinClass = (typeof CABIN_CLASSES)[number];

export const BOOKING_TYPES = ['one_way', 'round_trip'] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export const PASSENGER_TYPES = ['adult', 'child', 'infant'] as const;
export type PassengerType = (typeof PASSENGER_TYPES)[number];

/** FLT-12: adult is 12 or older, child 2-11, infant under 2. */
export const ADULT_MIN_AGE_YEARS = 12;
export const CHILD_MIN_AGE_YEARS = 2;

/** FLT-12: an infant pays 10% of the cabin fare and occupies no seat. */
export const INFANT_FARE_PERCENT = 10;

/** FLT-22, HTL-18: a hold lasts ten minutes. */
export const HOLD_MINUTES = 10;
export const HOLD_MS = HOLD_MINUTES * 60 * 1000;

/**
 * The Departed cron lags up to a minute (`PLAN.md` 8.7), so a flight whose
 * departure falls inside that window is refused as departing rather than sold
 * (`PLAN.md` 8.1, `modules.md` 3).
 */
export const DEPARTURE_LAG_MS = 60 * 1000;

/** One-way is one segment, round trip two (`data-model.md` 9, `type`). */
export const SEGMENTS_BY_TYPE: Record<BookingType, number> = {
  one_way: 1,
  round_trip: 2,
};

/** FLT-25: the three groups `GET /api/flight-bookings` renders (`PLAN.md` 6). */
export const BOOKING_GROUPS = ['upcoming', 'past', 'cancelled'] as const;
export type BookingGroup = (typeof BOOKING_GROUPS)[number];

export const STATUSES_BY_GROUP: Record<BookingGroup, BookingStatus[]> = {
  upcoming: ['confirmed', 'pending_payment'],
  past: ['completed', 'expired'],
  cancelled: ['cancelled'],
};
