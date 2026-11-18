import {
  BOOKING_STATUSES,
  BOOKING_TRANSITIONS,
  canTransition,
} from '../../src/common/enums/booking-status';

describe('booking lifecycle (GEN-11)', () => {
  it('exposes exactly the five wire tokens', () => {
    expect(BOOKING_STATUSES).toEqual([
      'pending_payment',
      'confirmed',
      'completed',
      'expired',
      'cancelled',
    ]);
  });

  it('allows only the four defined transitions', () => {
    expect(canTransition('pending_payment', 'confirmed')).toBe(true);
    expect(canTransition('pending_payment', 'expired')).toBe(true);
    expect(canTransition('confirmed', 'completed')).toBe(true);
    expect(canTransition('confirmed', 'cancelled')).toBe(true);
  });

  it('rejects every other pair', () => {
    expect(canTransition('pending_payment', 'cancelled')).toBe(false);
    expect(canTransition('confirmed', 'expired')).toBe(false);
    expect(canTransition('completed', 'cancelled')).toBe(false);
    expect(canTransition('cancelled', 'confirmed')).toBe(false);
    expect(canTransition('expired', 'confirmed')).toBe(false);
  });

  it('has no outgoing transitions from a terminal state', () => {
    expect(BOOKING_TRANSITIONS.completed).toEqual([]);
    expect(BOOKING_TRANSITIONS.expired).toEqual([]);
    expect(BOOKING_TRANSITIONS.cancelled).toEqual([]);
  });
});