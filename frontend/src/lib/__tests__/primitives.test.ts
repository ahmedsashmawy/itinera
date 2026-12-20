import { describe, expect, it } from 'vitest';
import { formatMoney } from '../format/money';
import {
  formatDuration,
  formatInTimeZone,
  isIsoDate,
  nightsBetween,
  parseIsoDate,
  toIsoDate,
} from '../format/dates';
import { normalizeUploadPath } from '../format/media';
import { roleHomePath, sanitizeNextPath } from '../auth/safe-next';

describe('frontend shared primitives', () => {
  it('PAY-04: formats USD with 2 decimals, JPY with 0 decimals, and KWD with 3 decimals', () => {
    expect(formatMoney(24_500, 'USD')).toBe('$245.00');
    expect(formatMoney(15_000, 'JPY')).toBe('¥15,000');
    expect(formatMoney(1_500, 'KWD')).toContain('1.500');
    expect(formatMoney(-9_000, 'USD')).toBe('-$90.00');
  });

  it('GEN-06: renders the same UTC instant accurately in different IANA airport zones', () => {
    const utc = '2027-12-01T10:00:00.000Z';
    const cairoTime = formatInTimeZone(utc, 'Africa/Cairo', 'time');
    const nyTime = formatInTimeZone(utc, 'America/New_York', 'time');

    expect(cairoTime).toBe('12:00');
    expect(nyTime).toBe('05:00');
    expect(formatDuration(125)).toBe('2h 5m');
  });

  it('ACC-10: allows safe relative ?next= URLs and rejects open redirects', () => {
    expect(sanitizeNextPath('/flights?from=CAI&to=JFK')).toBe('/flights?from=CAI&to=JFK');
    expect(sanitizeNextPath('//evil.example/steal')).toBe('/');
    expect(sanitizeNextPath('/a/..//evil.com')).toBe('/');
    expect(sanitizeNextPath('/%2f/evil.com')).toBe('/');
    expect(sanitizeNextPath('https://evil.example')).toBe('/');
    expect(sanitizeNextPath('javascript:alert(1)')).toBe('/');
    expect(sanitizeNextPath('/\\evil')).toBe('/');
    expect(roleHomePath('admin')).toBe('/admin');
    expect(roleHomePath('moderator', 'airline')).toBe('/moderator/airline');
    expect(roleHomePath('moderator', 'hotel')).toBe('/moderator/hotel');
  });

  it('validates, converts, and diffs calendar ISO dates without shifting days', () => {
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2027-02-30')).toBe(false);
    expect(isIsoDate('2027-3-1')).toBe(false);
    expect(isIsoDate(null)).toBe(false);

    const parsed = parseIsoDate('2027-01-31');
    expect(parsed).toBeDefined();
    expect(toIsoDate(parsed!)).toBe('2027-01-31');
    expect(parseIsoDate('2027-02-30')).toBeUndefined();

    expect(nightsBetween('2027-01-31', '2027-02-02')).toBe(2);
    expect(nightsBetween('2027-01-10', '2027-01-10')).toBe(0);
    expect(nightsBetween('2027-01-12', '2027-01-10')).toBe(0);
    expect(nightsBetween(null, '2027-01-10')).toBe(0);
  });

  it('normalizes upload-only media paths consistently', () => {
    expect(normalizeUploadPath('/uploads/posts/a.png')).toBe('/uploads/posts/a.png');
    expect(normalizeUploadPath('https://api.example/uploads/posts/b.png')).toBe('/uploads/posts/b.png');
    expect(normalizeUploadPath('https://cdn.example/images/c.png')).toBeNull();
    expect(normalizeUploadPath('/uploads/')).toBeNull();
    expect(normalizeUploadPath('javascript:alert(1)')).toBeNull();
  });
});
