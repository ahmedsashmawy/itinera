import { TimezoneService } from '../../../src/common/timezone/timezone.service';
import { groupBookings, groupOf, hasCheckOutPassed, isCompletable } from '../../../src/hotel-bookings/lifecycle';

const cairo = { timeZone: 'Africa/Cairo', checkOutTime: '12:00' };
const tz = new TimezoneService();

describe('hasCheckOutPassed', () => {
  it('is false at any time on the check-out date, even after the check-out time', () => {
    // 09:59 and 21:00 UTC are 11:59 and 23:00 in Cairo on the 20th.
    expect(hasCheckOutPassed('2026-11-20', cairo, new Date('2026-11-20T09:59:00Z'), tz)).toBe(false);
    expect(hasCheckOutPassed('2026-11-20', cairo, new Date('2026-11-20T21:00:00Z'), tz)).toBe(false);
  });
  it('is true from the start of the day after the check-out date in the hotel zone', () => {
    // 22:00 UTC on the 20th is 00:00 on the 21st in Cairo.
    expect(hasCheckOutPassed('2026-11-20', cairo, new Date('2026-11-20T22:00:00Z'), tz)).toBe(true);
  });
  it("uses the hotel's zone, not UTC", () => {
    // 23:30 UTC on the 19th is already 01:30 on the 20th in Cairo: the next day has started there.
    expect(hasCheckOutPassed('2026-11-19', { timeZone: 'Africa/Cairo' }, new Date('2026-11-19T23:30:00Z'), tz)).toBe(true);
    expect(hasCheckOutPassed('2026-11-19', { timeZone: 'UTC' }, new Date('2026-11-19T23:30:00Z'), tz)).toBe(false);
  });
  it('without a check-out time, passes at the start of the following day', () => {
    const utc = { timeZone: 'UTC' };
    expect(hasCheckOutPassed('2026-11-20', utc, new Date('2026-11-20T23:59:00Z'), tz)).toBe(false);
    expect(hasCheckOutPassed('2026-11-20', utc, new Date('2026-11-21T00:00:00Z'), tz)).toBe(true);
  });
});

describe('isCompletable', () => {
  const after = new Date('2026-11-21T00:00:00Z');
  it('a Confirmed booking past check-out is completable', () => {
    expect(isCompletable({ status: 'confirmed', checkOut: '2026-11-20' }, cairo, after, tz)).toBe(true);
  });
  it('a Confirmed booking before check-out is not', () => {
    expect(isCompletable({ status: 'confirmed', checkOut: '2026-11-22' }, cairo, after, tz)).toBe(false);
  });
  it.each(['pending_payment', 'expired', 'cancelled', 'completed'] as const)('a %s booking never is', (status) => {
    expect(isCompletable({ status, checkOut: '2026-11-01' }, cairo, after, tz)).toBe(false);
  });
});

describe('groupOf', () => {
  const now = new Date('2026-11-17T12:00:00Z');
  it.each([
    ['confirmed', '2026-11-25', 'upcoming'],
    ['pending_payment', '2026-11-25', 'upcoming'],
    ['confirmed', '2026-11-10', 'past'],
    ['completed', '2026-11-10', 'past'],
    ['expired', '2026-11-25', 'past'],
    ['cancelled', '2026-11-25', 'cancelled'],
  ] as const)('%s with check-out %s is %s', (status, checkOut, group) => {
    expect(groupOf({ status, checkOut }, cairo, now, tz)).toBe(group);
  });
});

describe('groupBookings', () => {
  it('puts every booking in exactly one group, keeping order', () => {
    const now = new Date('2026-11-17T12:00:00Z');
    const bookings = [
      { id: 'a', status: 'confirmed' as const, checkOut: '2026-12-01' },
      { id: 'b', status: 'cancelled' as const, checkOut: '2026-12-01' },
      { id: 'c', status: 'completed' as const, checkOut: '2026-11-01' },
      { id: 'd', status: 'confirmed' as const, checkOut: '2026-12-05' },
    ];
    const groups = groupBookings(bookings, () => cairo, now, tz);
    expect(groups.upcoming.map((b) => b.id)).toEqual(['a', 'd']);
    expect(groups.past.map((b) => b.id)).toEqual(['c']);
    expect(groups.cancelled.map((b) => b.id)).toEqual(['b']);
  });
});
