import { TimezoneService } from '../../src/common/timezone/timezone.service';

/**
 * GEN-06 is the lane's cross-cutting ID: one utility converts wall clocks to
 * UTC and back, and every flight path has to go through it.
 */
describe('TimezoneService (GEN-06, FLT-03)', () => {
  const timezone = new TimezoneService();

  it('resolves a zoned calendar day to a UTC half-open range', () => {
    const cairo = timezone.toUtcRange('2026-11-18', 'Africa/Cairo');
    expect(cairo.start.toISOString()).toBe('2026-11-17T22:00:00.000Z');
    expect(cairo.end.toISOString()).toBe('2026-11-18T22:00:00.000Z');

    // London's spring-forward day is 23 hours long, not 24.
    const london = timezone.toUtcRange('2026-03-29', 'Europe/London');
    expect(london.start.toISOString()).toBe('2026-03-29T00:00:00.000Z');
    expect(london.end.toISOString()).toBe('2026-03-29T23:00:00.000Z');
  });

  it('formats an instant with the zone offset and reports its local date', () => {
    expect(timezone.format(new Date('2026-11-18T00:00:00Z'), 'Africa/Cairo')).toBe(
      '2026-11-18T02:00:00+02:00',
    );
    expect(timezone.format(new Date('2026-11-18T00:00:00Z'), 'Asia/Tokyo')).toBe(
      '2026-11-18T09:00:00+09:00',
    );
    expect(timezone.dateInZone(new Date('2026-11-18T23:30:00Z'), 'Africa/Cairo')).toBe('2026-11-19');
  });

  it('reads a suffix-free local date-time in the airport zone (FLT-03)', () => {
    expect(timezone.fromLocalDateTime('2026-12-01T10:00', 'Africa/Cairo').toISOString()).toBe(
      '2026-12-01T08:00:00.000Z',
    );
    expect(timezone.fromLocalDateTime('2026-12-01T10:00', 'America/New_York').toISOString()).toBe(
      '2026-12-01T15:00:00.000Z',
    );
    expect(timezone.fromLocalDateTime('2026-12-01T10:00', 'Asia/Tokyo').toISOString()).toBe(
      '2026-12-01T01:00:00.000Z',
    );
  });

  it('uses the post-jump offset on a DST spring-forward wall clock', () => {
    // London enters BST at 01:00Z on 29/03/2026, so 03:00 local is 02:00Z.
    expect(timezone.fromLocalDateTime('2026-03-29T03:00', 'Europe/London').toISOString()).toBe(
      '2026-03-29T02:00:00.000Z',
    );
  });

  it('returns the wall clock and zone a stored instant falls on (FLT-17)', () => {
    expect(timezone.localPartsAt(new Date('2026-12-01T08:00:00Z'), 'Africa/Cairo')).toEqual({
      local: '2026-12-01T10:00',
      timeZone: 'Africa/Cairo',
    });
  });

  it('rejects malformed wall clocks and impossible times', () => {
    expect(() => timezone.fromLocalDateTime('2026-12-01 10:00', 'Africa/Cairo')).toThrow(
      /YYYY-MM-DDTHH:mm/,
    );
    expect(() => timezone.fromLocalDateTime('2026-12-01T10:00Z', 'Africa/Cairo')).toThrow(
      /YYYY-MM-DDTHH:mm/,
    );
    expect(() => timezone.fromLocalDateTime('2026-12-01T25:00', 'Africa/Cairo')).toThrow(
      /does not exist/,
    );
    expect(() => timezone.fromLocalDateTime('2026-12-01T10:75', 'Africa/Cairo')).toThrow(
      /does not exist/,
    );
    expect(() => timezone.fromLocalDateTime('2026-02-30T10:00', 'Africa/Cairo')).toThrow(
      /does not exist/,
    );
  });

  it('rejects bad dates, instants and zones as VALIDATION_FAILED', () => {
    expect(() => timezone.toUtcRange('18-11-2026', 'Africa/Cairo')).toThrow(/YYYY-MM-DD/);
    expect(() => timezone.toUtcRange('2026-02-30', 'Africa/Cairo')).toThrow(/does not exist/);
    expect(() => timezone.toUtcRange('2026-11-18', 'Mars/Olympus')).toThrow(/IANA/);
    expect(() => timezone.dateInZone(new Date('not-a-date'), 'Africa/Cairo')).toThrow(
      /Invalid instant/,
    );
    expect(() => timezone.localPartsAt(new Date('2026-11-18T00:00:00Z'), 'Mars/Olympus')).toThrow(
      /IANA/,
    );
  });
});
