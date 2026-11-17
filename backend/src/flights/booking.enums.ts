/**
 * Wire and storage vocabulary for the flight booking aggregate.
 *
 * `docs/api-conventions.md` section 4 fixes enum values as snake_case on the
 * wire, and `docs/design/data-model.md` section 9 stores the same values, so
 * one literal set serves both. This file has no imports so that the pure fare
 * maths and the PDF builder can use it without pulling a database driver in.
 */

export const CABIN_CLASSES = ['economy', 'premium_economy', 'business', 'first'] as const;
export type CabinClass = (typeof CABIN_CLASSES)[number];

export const BOOKING_TYPES = ['one_way', 'round_trip'] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export const BOOKING_STATUSES = [
  'pending_payment',
  'confirmed',
  'completed',
  'expired',
  'cancelled',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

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

/** FLT-25: the three groups `GET /api/flight-bookings` renders (`PLAN.md` 6). */
export const BOOKING_GROUPS = ['upcoming', 'past', 'cancelled'] as const;
export type BookingGroup = (typeof BOOKING_GROUPS)[number];

export const STATUSES_BY_GROUP: Record<BookingGroup, BookingStatus[]> = {
  upcoming: ['confirmed', 'pending_payment'],
  past: ['completed', 'expired'],
  cancelled: ['cancelled'],
};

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
