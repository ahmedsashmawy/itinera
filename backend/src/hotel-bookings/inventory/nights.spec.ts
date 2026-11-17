import { expandNights, isCalendarDate, rangeContainsNight, todayIn } from './nights';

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

describe('isCalendarDate', () => {
  it.each(['2026-11-20', '2028-02-29'])('accepts %s', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });
  it.each(['2026-11-31', '2026-2-01', '20/11/2026', '', 20261120])('rejects %p', (value) => {
    expect(isCalendarDate(value)).toBe(false);
  });
});

describe('todayIn', () => {
  it("uses the hotel's zone, not the server's", () => {
    const lateEveningUtc = new Date('2026-11-17T23:30:00Z');
    expect(todayIn('Africa/Cairo', lateEveningUtc)).toBe('2026-11-18');
    expect(todayIn('UTC', lateEveningUtc)).toBe('2026-11-17');
  });
});

describe('rangeContainsNight', () => {
  const range = { from: '2026-11-20', to: '2026-11-23' };
  it('contains its first night', () => {
    expect(rangeContainsNight(range, '2026-11-20')).toBe(true);
  });
  it('contains its last night before `to`', () => {
    expect(rangeContainsNight(range, '2026-11-22')).toBe(true);
  });
  it('excludes `to` itself, like a check-out (OQ-9 proposal)', () => {
    expect(rangeContainsNight(range, '2026-11-23')).toBe(false);
  });
  it('excludes the night before `from`', () => {
    expect(rangeContainsNight(range, '2026-11-19')).toBe(false);
  });
});
