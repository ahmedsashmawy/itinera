import { describe, expect, it } from 'vitest';
import {
  arrivalAfterDeparture,
  flightDurationMinutes,
  isWallClock,
  wallClockToUtc,
} from '../flight-time';

describe('isWallClock', () => {
  it('accepts the exact datetime-local shape', () => {
    expect(isWallClock('2026-12-01T10:00')).toBe(true);
    expect(isWallClock('2026-01-05T00:30')).toBe(true);
  });

  it('rejects seconds, zones and partial values', () => {
    expect(isWallClock('2026-12-01T10:00:00')).toBe(false);
    expect(isWallClock('2026-12-01T10:00Z')).toBe(false);
    expect(isWallClock('2026-12-01')).toBe(false);
    expect(isWallClock('')).toBe(false);
  });
});

describe('wallClockToUtc', () => {
  it('maps a Cairo winter wall clock to UTC (UTC+2)', () => {
    expect(wallClockToUtc('2026-12-01T10:00', 'Africa/Cairo')?.toISOString()).toBe(
      '2026-12-01T08:00:00.000Z',
    );
  });

  it('maps a New York winter wall clock to UTC (UTC-5)', () => {
    expect(wallClockToUtc('2026-12-01T14:00', 'America/New_York')?.toISOString()).toBe(
      '2026-12-01T19:00:00.000Z',
    );
  });

  it('applies daylight saving time for a summer instant', () => {
    expect(wallClockToUtc('2026-07-01T10:00', 'America/New_York')?.toISOString()).toBe(
      '2026-07-01T14:00:00.000Z',
    );
  });

  it('returns null for malformed values and unknown zones', () => {
    expect(wallClockToUtc('2026-12-01T10:00:00', 'Africa/Cairo')).toBeNull();
    expect(wallClockToUtc('2026-12-01T10:00', 'Not/AZone')).toBeNull();
    expect(wallClockToUtc('', 'Africa/Cairo')).toBeNull();
  });
});

describe('arrivalAfterDeparture', () => {  it('compares both airport clocks in UTC', () => {
    expect(
      arrivalAfterDeparture(
        '2026-12-01T10:00',
        'Africa/Cairo',
        '2026-12-01T14:00',
        'America/New_York',
      ),
    ).toBe(true);
  });

  it('accepts a westbound arrival whose local clock is earlier', () => {
    expect(
      arrivalAfterDeparture(
        '2026-12-01T10:00',
        'Africa/Cairo',
        '2026-12-01T09:00',
        'America/New_York',
      ),
    ).toBe(true);
  });

  it('rejects an arrival that is earlier in UTC', () => {
    expect(
      arrivalAfterDeparture(
        '2026-12-01T10:00',
        'America/New_York',
        '2026-12-01T10:00',
        'Africa/Cairo',
      ),
    ).toBe(false);
  });

  it('rejects equal instants', () => {
    expect(
      arrivalAfterDeparture(
        '2026-12-01T10:00',
        'Africa/Cairo',
        '2026-12-01T10:00',
        'Africa/Cairo',
      ),
    ).toBe(false);
  });
});

describe('flightDurationMinutes', () => {
  it('measures a cross-zone flight in UTC, not by the local clocks', () => {
    expect(
      flightDurationMinutes(
        '2027-03-01T10:00',
        'Africa/Cairo',
        '2027-03-01T14:00',
        'America/New_York',
      ),
    ).toBe(660);
  });

  it('measures a same-zone flight from the wall clocks', () => {
    expect(
      flightDurationMinutes(
        '2026-12-01T08:30',
        'Africa/Cairo',
        '2026-12-01T10:05',
        'Africa/Cairo',
      ),
    ).toBe(95);
  });

  it('returns null for an arrival at or before departure and for bad zones', () => {
    expect(
      flightDurationMinutes(
        '2026-12-01T10:00',
        'Africa/Cairo',
        '2026-12-01T10:00',
        'Africa/Cairo',
      ),
    ).toBeNull();
    expect(
      flightDurationMinutes('2026-12-01T10:00', 'Not/AZone', '2026-12-01T12:00', 'Africa/Cairo'),
    ).toBeNull();
  });
});
