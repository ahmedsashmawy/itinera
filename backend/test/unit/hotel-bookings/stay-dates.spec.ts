import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';
import { daysBetween } from '../../../src/hotel-bookings/inventory/nights';
import { assertStayDates } from '../../../src/hotel-bookings/stay-dates';

function fieldOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    expect((err as HotelFailure).code).toBe('VALIDATION_FAILED');
    return (err as HotelFailure).details[0]?.field as string;
  }
  throw new Error('expected a failure');
}

describe('assertStayDates', () => {
  const today = '2026-11-17';

  it('returns the nights of a valid stay', () => {
    expect(assertStayDates('2026-11-17', '2026-11-19', today)).toEqual(['2026-11-17', '2026-11-18']);
  });
  it('rejects a zero-night stay', () => {
    expect(fieldOf(() => assertStayDates('2026-11-20', '2026-11-20', today))).toBe('checkOut');
  });
  it('rejects check-out before check-in', () => {
    expect(fieldOf(() => assertStayDates('2026-11-20', '2026-11-19', today))).toBe('checkOut');
  });
  it('rejects a check-in in the past', () => {
    expect(fieldOf(() => assertStayDates('2026-11-16', '2026-11-18', today))).toBe('checkIn');
  });
  it('rejects malformed and impossible dates', () => {
    expect(fieldOf(() => assertStayDates('2026-11-31', '2026-12-02', today))).toBe('checkIn');
    expect(fieldOf(() => assertStayDates('2026-11-20', '20/11/2026', today))).toBe('checkOut');
  });
});

describe('daysBetween', () => {
  it('counts calendar days across a month boundary', () => {
    expect(daysBetween('2026-11-28', '2026-12-03')).toBe(5);
  });
  it('is negative when the second date is earlier', () => {
    expect(daysBetween('2026-11-20', '2026-11-18')).toBe(-2);
  });
});
