// isCalendarDate and rangeContainsNight are P5's (date-ranges.ts), pinned by test/unit/hotels/date-ranges.spec.ts.
import { daysBetween, expandNights } from '../../../src/hotel-bookings/inventory/nights';

describe('expandNights', () => {
  it('returns one entry per night, check-out excluded', () => {
    expect(expandNights('2026-11-20', '2026-11-23')).toEqual(['2026-11-20', '2026-11-21', '2026-11-22']);
  });
  it('returns no nights for a zero-night stay', () => {
    expect(expandNights('2026-11-20', '2026-11-20')).toEqual([]);
  });
  it('returns no nights when check-out is before check-in', () => {
    expect(expandNights('2026-11-23', '2026-11-20')).toEqual([]);
  });
  it('crosses month and year boundaries', () => {
    expect(expandNights('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  });
  it('rejects impossible dates instead of rolling them over', () => {
    expect(() => expandNights('2026-02-30', '2026-03-02')).toThrow('Invalid calendar date');
  });
});

describe('daysBetween', () => {
  it('rejects impossible dates instead of returning NaN', () => {
    expect(() => daysBetween('2026-11-20', '2026-02-30')).toThrow('Invalid calendar date');
  });
});
