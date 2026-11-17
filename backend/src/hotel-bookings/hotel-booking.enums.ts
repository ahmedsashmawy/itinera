/**
 * Wire and storage vocabulary for the hotel booking aggregate.
 *
 * `docs/api-conventions.md` 4 and 9 fix enum values as snake_case on the wire,
 * and `docs/design/data-model.md` 13 stores the same values, so one literal set
 * serves both. No imports, so pure code and specs can use it without a driver.
 */

export const HOTEL_BOOKING_STATUSES = [
  'pending_payment',
  'confirmed',
  'completed',
  'expired',
  'cancelled',
] as const;
export type HotelBookingStatus = (typeof HOTEL_BOOKING_STATUSES)[number];

/**
 * The only transitions (`api-conventions.md` 9, `modules.md` 6). P7's
 * `transition()` applies them as a conditional update on `{ _id, status: from }`.
 */
export const HOTEL_BOOKING_TRANSITIONS: ReadonlyArray<{
  from: HotelBookingStatus;
  to: HotelBookingStatus;
  trigger: string;
}> = [
  { from: 'pending_payment', to: 'confirmed', trigger: 'verified payment webhook (HTL-17)' },
  { from: 'pending_payment', to: 'expired', trigger: 'hold sweep, holdExpiresAt passed (HTL-18)' },
  { from: 'confirmed', to: 'cancelled', trigger: 'owner cancels before check-in (HTL-21)' },
  { from: 'confirmed', to: 'completed', trigger: "check-out passed in the hotel's zone (HTL-23)" },
];

export const ROOM_NIGHT_STATES = ['held', 'booked'] as const;
export type RoomNightState = (typeof ROOM_NIGHT_STATES)[number];

/** HTL-18: a hold lasts ten minutes. */
export const HOLD_MINUTES = 10;
export const HOLD_MS = HOLD_MINUTES * 60 * 1000;

/** HTL-20 groups, as `PLAN.md` 6 defines them for every booking list. */
export const BOOKING_GROUPS = ['upcoming', 'past', 'cancelled'] as const;
export type BookingGroup = (typeof BOOKING_GROUPS)[number];

export const STATUSES_BY_GROUP: Record<BookingGroup, HotelBookingStatus[]> = {
  upcoming: ['confirmed', 'pending_payment'],
  past: ['completed', 'expired'],
  cancelled: ['cancelled'],
};

/** HTL-16: children are 0-17; 18 and over is an adult. */
export const CHILD_MAX_AGE = 17;

/** HTL-23 and HTL-26 limits (`data-model.md` 14). */
export const REVIEW_COMMENT_MAX = 1000;
export const REVIEW_REPLY_MAX = 500;
export const RATING_MIN = 1;
export const RATING_MAX = 5;
