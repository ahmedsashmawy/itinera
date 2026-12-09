import { describe, expect, it } from 'vitest';
import {
  addCalendarDays,
  formatCalendarDate,
  formatCalendarRange,
  isIsoDate,
  todayIso,
} from '../dates';

describe('itinerary calendar dates', () => {
  it('accepts only real ISO calendar dates', () => {
    expect(isIsoDate('2026-12-08')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-2-8')).toBe(false);
    expect(isIsoDate('not-a-date')).toBe(false);
  });

  it('adds whole calendar days across month and year boundaries', () => {
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addCalendarDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addCalendarDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('formats day dates in UTC so the label never shifts by locale timezone', () => {
    expect(
      formatCalendarDate('2026-12-08', { weekday: 'long', day: '2-digit', month: 'short' }),
    ).toBe('Tuesday, Dec 08');
  });

  it('collapses a single-day range and keeps multi-day ranges readable', () => {
    expect(formatCalendarRange('2026-12-08', '2026-12-08')).toBe(
      formatCalendarDate('2026-12-08'),
    );
    expect(formatCalendarRange('2026-12-08', '2026-12-10')).toContain('–');
  });

  it('returns today as a valid ISO date', () => {
    expect(isIsoDate(todayIso())).toBe(true);
  });
});
