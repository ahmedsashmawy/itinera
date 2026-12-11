import { describe, expect, it } from 'vitest';
import { formatEffectiveDate } from '../effective-date';

describe('formatEffectiveDate (GEN-06)', () => {
  it('shows a schedule change in the airport-local time it was written in', () => {
    expect(formatEffectiveDate('2027-12-01T11:00:00+02:00')).toBe('1 Dec 2027, 11:00 (UTC+02:00)');
    expect(formatEffectiveDate('2027-12-01T23:30:00-05:00')).toBe('1 Dec 2027, 23:30 (UTC-05:00)');
  });

  it('keeps a UTC instant, a plain check-in date and anything else readable', () => {
    expect(formatEffectiveDate('2027-12-01T09:00:00.000Z')).toBe('1 Dec 2027, 09:00 (UTC)');
    expect(formatEffectiveDate('2027-12-01')).toBe('1 Dec 2027');
    expect(formatEffectiveDate('soon')).toBe('soon');
  });
});
