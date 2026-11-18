import { TimezoneService } from '../../src/common/timezone/timezone.service';

describe('TimezoneService (GEN-06)', () => {
  const timezone = new TimezoneService();

  it('turns a Cairo local date into the UTC day range', () => {
    const range = timezone.toUtcRange('2026-11-18', 'Africa/Cairo');
    expect(range.start.toISOString()).toBe('2026-11-17T22:00:00.000Z');
    expect(range.end.toISOString()).toBe('2026-11-18T22:00:00.000Z');
  });

  it('handles the 23-hour London day when DST starts', () => {
    const range = timezone.toUtcRange('2026-03-29', 'Europe/London');
    expect(range.start.toISOString()).toBe('2026-03-29T00:00:00.000Z');
    expect(range.end.toISOString()).toBe('2026-03-29T23:00:00.000Z');
  });

  it('formats an instant with its zone offset', () => {
    expect(timezone.format(new Date('2026-11-18T00:00:00Z'), 'Africa/Cairo')).toBe(
      '2026-11-18T02:00:00+02:00',
    );
    expect(timezone.format(new Date('2026-11-18T00:00:00Z'), 'Asia/Tokyo')).toBe(
      '2026-11-18T09:00:00+09:00',
    );
  });

  it('reports the calendar date of an instant in a zone', () => {
    expect(timezone.dateInZone(new Date('2026-11-18T23:30:00Z'), 'Africa/Cairo')).toBe('2026-11-19');
  });

  it('rejects a malformed date, invalid instant or an unknown zone as VALIDATION_FAILED', () => {
    expect(() => timezone.toUtcRange('18-11-2026', 'Africa/Cairo')).toThrow(/YYYY-MM-DD/);
    expect(() => timezone.toUtcRange('2026-02-30', 'Africa/Cairo')).toThrow(/does not exist/);
    expect(() => timezone.toUtcRange('2026-11-18', 'Mars/Olympus')).toThrow(/IANA/);
    expect(() => timezone.dateInZone(new Date('not-a-date'), 'Africa/Cairo')).toThrow(/Invalid instant/);
    expect(() => timezone.dateInZone(new Date('2026-11-18T00:00:00Z'), 'Mars/Olympus')).toThrow(/IANA/);
  });
});