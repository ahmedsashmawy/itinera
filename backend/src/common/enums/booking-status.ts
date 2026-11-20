/**
 * GEN-11: the booking lifecycle enum. P1 owns the values and the transition
 * table; P4, P6 and P7 own the writes. No module defines its own copy.
 */
export const BOOKING_STATUSES = [
  'pending_payment',
  'confirmed',
  'completed',
  'expired',
  'cancelled',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** The only transitions that exist (PLAN.md section 6, api-conventions.md 9). */
export const BOOKING_TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = Object.freeze({
  pending_payment: ['confirmed', 'expired'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  expired: [],
  cancelled: [],
});

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return BOOKING_TRANSITIONS[from].includes(to);
}

/**
 * The status a transition starts from, derived from the one table above rather
 * than restated: a conditional update needs `where` as well as `set` (P7's
 * payments transitions), and two copies of the table would drift.
 */
export function transitionSource(to: BookingStatus): BookingStatus | undefined {
  return (Object.keys(BOOKING_TRANSITIONS) as BookingStatus[]).find((from) =>
    BOOKING_TRANSITIONS[from].includes(to),
  );
}

export const FLIGHT_STATUSES = ['scheduled', 'departed', 'cancelled'] as const;
export type FlightStatus = (typeof FLIGHT_STATUSES)[number];