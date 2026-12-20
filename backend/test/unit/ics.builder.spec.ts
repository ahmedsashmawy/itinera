import {
  addIcsDays,
  buildFlightBookingIcs,
  buildItineraryIcs,
  escapeIcsText,
  foldIcsLine,
  formatIcsDate,
  formatUtcTimestamp,
} from '../../src/common/calendar/ics.builder';

/**
 * RFC 5545 is strict about bytes, not about intent: CRLF everywhere, 75-octet
 * folded lines, escaped text values, UTC DATE-TIMEs and an exclusive DTEND on
 * an all-day event. These tests read the output the way a calendar client does.
 */

const NOW = new Date('2026-12-21T09:00:00.000Z');

/** Every physical line, with the trailing CRLF accounted for. */
function physicalLines(ics: string): string[] {
  const parts = ics.split('\r\n');
  // A valid calendar ends with CRLF, so the split leaves one empty tail.
  expect(parts[parts.length - 1]).toBe('');
  return parts.slice(0, -1);
}

/** Reverse the fold: a leading space continues the previous line. */
function unfold(ics: string): string[] {
  return physicalLines(ics).reduce<string[]>((logical, line) => {
    if (line.startsWith(' ')) {
      logical[logical.length - 1] += line.slice(1);
    } else {
      logical.push(line);
    }
    return logical;
  }, []);
}

function octets(line: string): number {
  return Buffer.byteLength(line, 'utf8');
}

function flightInput(overrides: Record<string, unknown> = {}) {
  return {
    reference: 'TRV-7KQ2M9',
    now: NOW,
    passengers: [{ name: 'Amira Hassan' }, { name: 'Omar Hassan' }],
    segments: [
      {
        flightNumber: 'MS-701',
        airlineName: 'EgyptAir',
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureUtc: '2027-12-01T08:30:00.000Z',
        arrivalUtc: '2027-12-01T12:05:00.000Z',
        cabinClass: 'economy',
      },
    ],
    ...overrides,
  };
}

describe('iCalendar builder (RFC 5545)', () => {
  it('writes the calendar envelope with CRLF line endings and a trailing CRLF', () => {
    const ics = buildFlightBookingIcs(flightInput());
    const lines = physicalLines(ics);

    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('PRODID:-//Itinera//Travel Platform//EN');
    expect(lines).toContain('CALSCALE:GREGORIAN');
    expect(lines).toContain('METHOD:PUBLISH');
    expect(lines[lines.length - 1]).toBe('END:VCALENDAR');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);

    // No bare LF and no bare CR anywhere: every break is the CRLF pair.
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('escapes backslashes, semicolons, commas and line breaks in text values', () => {
    expect(escapeIcsText('a\\b;c,d\r\ne\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf');

    const ics = buildItineraryIcs({
      id: '66f1a0c2b1d4e5f6a7b8c9e0',
      title: 'Oslo; Bergen, 2027',
      now: NOW,
      days: [],
    });
    expect(unfold(ics)).toContain('X-WR-CALNAME:Oslo\\; Bergen\\, 2027');
  });

  it('formats UTC DATE-TIME, DATE and the exclusive all-day DTEND', () => {
    expect(formatUtcTimestamp(new Date('2027-12-01T08:30:00.000Z'))).toBe('20271201T083000Z');
    expect(formatUtcTimestamp('2027-12-01T08:30:00.000Z')).toBe('20271201T083000Z');
    expect(formatIcsDate('2027-12-01')).toBe('20271201');
    expect(formatIcsDate(new Date('2027-12-01T23:00:00.000Z'))).toBe('20271201');
    // RFC 5545 3.8.2.2: DTEND of an all-day event is the next day.
    expect(addIcsDays('2027-12-31', 1)).toBe('2028-01-01');
  });

  it('folds at 75 octets and never splits a multi-byte UTF-8 character', () => {
    // 25 three-byte characters are exactly 75 octets; the next one starts the fold.
    const japanese = 'こんにちは'.repeat(5); // 25 characters, 75 octets
    const folded = foldIcsLine(`${japanese}世界`);
    const parts = folded.split('\r\n');

    expect(parts[0]).toBe(japanese);
    expect(octets(parts[0])).toBe(75);
    expect(parts[1]).toBe(` ${'世界'}`);

    const long =
      'مرحبا بالعالم، هذه رحلة إلى القاهرة '.repeat(4) + 'こんにちは世界、東京へようこそ。'.repeat(4);
    const ics = buildItineraryIcs({
      id: '66f1a0c2b1d4e5f6a7b8c9e0',
      title: 'Cairo and Tokyo',
      now: NOW,
      days: [
        {
          order: 1,
          date: '2027-12-01',
          city: 'Cairo',
          notes: long,
          activities: [],
        },
      ],
    });

    const lines = physicalLines(ics);
    for (const line of lines) {
      expect(octets(line)).toBeLessThanOrEqual(75);
    }
    // Every continuation is the one-space prefix, and unfolding restores the
    // exact text: a codepoint split mid-way would not round-trip.
    expect(lines.filter((line) => line.startsWith(' ')).length).toBeGreaterThan(0);
    expect(unfold(ics)).toContain(`DESCRIPTION:${escapeIcsText(long)}`);
  });

  it('writes one VEVENT per segment with a deterministic UID and UTC instants', () => {
    const ics = buildFlightBookingIcs(
      flightInput({
        segments: [
          {
            flightNumber: 'MS-701',
            airlineName: 'EgyptAir',
            departureAirportId: 'CAI',
            arrivalAirportId: 'DXB',
            departureUtc: '2027-12-01T08:30:00.000Z',
            arrivalUtc: '2027-12-01T12:05:00.000Z',
            cabinClass: 'economy',
          },
          {
            flightNumber: 'MS-702',
            airlineName: 'EgyptAir',
            departureAirportId: 'DXB',
            arrivalAirportId: 'CAI',
            departureUtc: '2027-12-08T15:00:00.000Z',
            arrivalUtc: '2027-12-08T18:10:00.000Z',
            cabinClass: 'business',
          },
        ],
      }),
    );
    const logical = unfold(ics);

    expect(logical.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(2);
    expect(logical).toContain('UID:flight-TRV-7KQ2M9-0@itinera.local');
    expect(logical).toContain('UID:flight-TRV-7KQ2M9-1@itinera.local');
    expect(logical).toContain('DTSTAMP:20261221T090000Z');
    expect(logical).toContain('DTSTART:20271201T083000Z');
    expect(logical).toContain('DTEND:20271201T120500Z');
    expect(logical).toContain('SUMMARY:MS-701 CAI → DXB');
    expect(logical).toContain('SUMMARY:MS-702 DXB → CAI');
    expect(logical).toContain('LOCATION:CAI');

    const description = logical.find((line) => line.startsWith('DESCRIPTION:'));
    expect(description).toContain('Reference: TRV-7KQ2M9');
    expect(description).toContain('Airline: EgyptAir');
    expect(description).toContain('Flight: MS-701');
    expect(description).toContain('From: CAI');
    expect(description).toContain('To: DXB');
    expect(description).toContain('Cabin: economy');
    expect(description).toContain('Passengers: Amira Hassan\\, Omar Hassan');
    // The line break inside the description is the escaped `\n`, not a real CRLF.
    expect(description).toContain('\\nAirline:');

    // Deterministic: the same input, byte for byte.
    expect(buildFlightBookingIcs(flightInput())).toBe(buildFlightBookingIcs(flightInput()));
  });

  it('writes an all-day event for every day without a timed activity', () => {
    const ics = buildItineraryIcs({
      id: '66f1a0c2b1d4e5f6a7b8c9e0',
      title: 'Cairo and Tokyo',
      now: NOW,
      days: [
        {
          order: 1,
          date: '2027-12-01',
          city: 'Cairo',
          notes: 'Arrive and settle in',
          activities: [{ name: 'Khan el-Khalili walk', description: 'Evening market' }],
        },
        {
          order: 2,
          date: '2027-12-02',
          city: 'Cairo',
          activities: [],
        },
      ],
    });
    const logical = unfold(ics);

    expect(logical).toContain('X-WR-CALNAME:Cairo and Tokyo');
    expect(logical.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(2);
    expect(logical).toContain('UID:itinerary-66f1a0c2b1d4e5f6a7b8c9e0-day-1@itinera.local');
    expect(logical).toContain('UID:itinerary-66f1a0c2b1d4e5f6a7b8c9e0-day-2@itinera.local');

    expect(logical).toContain('DTSTART;VALUE=DATE:20271201');
    expect(logical).toContain('DTEND;VALUE=DATE:20271202');
    // Day 2 is empty but still represented, with the exclusive next-day DTEND.
    expect(logical).toContain('DTSTART;VALUE=DATE:20271202');
    expect(logical).toContain('DTEND;VALUE=DATE:20271203');

    expect(logical).toContain('SUMMARY:Cairo');
    expect(logical).toContain('LOCATION:Cairo');
    const descriptions = logical.filter((line) => line.startsWith('DESCRIPTION:'));
    expect(descriptions[0]).toContain('Arrive and settle in');
    expect(descriptions[0]).toContain('Activities: Khan el-Khalili walk');
    expect(descriptions[1]).toBe('DESCRIPTION:');
  });

  it('writes a timed floating event when the day has an HH:mm activity', () => {
    const ics = buildItineraryIcs({
      id: '66f1a0c2b1d4e5f6a7b8c9e0',
      title: 'Cairo and Tokyo',
      now: NOW,
      days: [
        {
          order: 1,
          date: '2027-12-01',
          city: 'Cairo',
          activities: [
            { name: 'Museum', time: '14:00', description: 'Egyptian Museum' },
            { name: 'Pyramids', time: '09:30', description: 'Giza plateau' },
          ],
        },
        {
          order: 2,
          date: '2027-12-02',
          city: 'Cairo',
          // `9:30` is not `HH:mm`, so this day stays all-day.
          activities: [{ name: 'Nile cruise', time: '9:30' }],
        },
      ],
    });
    const logical = unfold(ics);

    // The earliest timed activity anchors the event; the time is floating (no Z).
    expect(logical).toContain('DTSTART:20271201T093000');
    expect(logical).toContain('DTEND:20271201T103000');
    expect(logical).toContain('SUMMARY:Pyramids');
    expect(logical).toContain(
      'DESCRIPTION:Giza plateau\\nActivities: 14:00 Museum\\; 09:30 Pyramids',
    );

    expect(logical).toContain('DTSTART;VALUE=DATE:20271202');
    expect(logical).toContain('DTEND;VALUE=DATE:20271203');
  });
});
