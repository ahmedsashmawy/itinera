/**
 * RFC 5545 (iCalendar) exports: FLT-23's calendar entry and ITN-28's itinerary.
 *
 * One renderer for both, mirroring `common/pdf/pdf-document.service.ts`: the
 * inputs are structural, so neither the booking schema nor the itinerary
 * aggregate is imported here.
 *
 * The rules this file owns (RFC 5545 3.1 and 3.3.11):
 * - every line ends in CRLF, including the last one;
 * - text values escape `\`, `;`, `,` and the line breaks;
 * - a physical line is folded at 75 octets, a continuation starts with one
 *   space (so it carries at most 74 octets of content), and a multi-byte UTF-8
 *   codepoint is never split across the fold;
 * - DATE-TIME values are UTC (`YYYYMMDDTHHMMSSZ`) and DATE values are
 *   `YYYYMMDD`, whose DTEND is exclusive (the next day).
 */

const CRLF = '\r\n';

/** RFC 5545 3.1: a content line is at most 75 octets, the CRLF excluded. */
const MAX_LINE_OCTETS = 75;

/** The space that starts a folded continuation line, counted in those 75. */
const FOLD_PREFIX = ' ';

const PRODID = '-//Itinera//Travel Platform//EN';

/** An arrival the snapshot never carried is shown as a two-hour flight. */
const DEFAULT_FLIGHT_MS = 2 * 60 * 60 * 1000;

/** A timed itinerary activity lasts an hour by default; the schema has no end. */
const DEFAULT_ACTIVITY_MINUTES = 60;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface FlightBookingIcsSegment {
  flightNumber?: string;
  airlineName?: string;
  departureAirportId?: string;
  arrivalAirportId?: string;
  /** ISO-8601 or a Date; the booking snapshot stores true UTC instants. */
  departureUtc: Date | string;
  arrivalUtc?: Date | string;
  cabinClass?: string;
}

export interface FlightBookingIcsPassenger {
  name: string;
}

export interface FlightBookingIcsInput {
  reference: string;
  segments: FlightBookingIcsSegment[];
  passengers: FlightBookingIcsPassenger[];
  /** DTSTAMP for every event; defaults to the clock, tests pass a fixed date. */
  now?: Date;
}

export interface ItineraryIcsActivity {
  name: string;
  /** `HH:mm` makes the day's event timed; anything else leaves it all-day. */
  time?: string;
  description?: string;
}

export interface ItineraryIcsDay {
  /** 1-based, contiguous; it keeps the UID stable across re-exports. */
  order: number;
  /** `YYYY-MM-DD`, the computed `dayDate`. */
  date: string;
  city?: string;
  notes?: string;
  activities: ItineraryIcsActivity[];
}

export interface ItineraryIcsInput {
  id: string;
  title: string;
  days: ItineraryIcsDay[];
  /** DTSTAMP for every event; defaults to the clock, tests pass a fixed date. */
  now?: Date;
}

/* ------------------------------------------------------------- primitives */

/**
 * RFC 5545 3.3.11. The backslash goes first, so the escapes this function adds
 * are not escaped a second time; CRLF, CR and LF all become the literal `\n`.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** `2027-12-01T08:30:00.000Z` -> `20271201T083000Z` (RFC 5545 3.3.5, UTC). */
export function formatUtcTimestamp(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const iso = date.toISOString();
  return `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}T${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
}

/** `2027-12-01` or a Date -> `20271201` (RFC 5545 3.3.4). */
export function formatIcsDate(value: Date | string): string {
  return isoDate(value).replace(/-/g, '');
}

/**
 * Whole calendar days on a `YYYY-MM-DD` string, no time zone. DTEND of an
 * all-day VEVENT is the day after the event (RFC 5545 3.8.2.2).
 */
export function addIcsDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/**
 * RFC 5545 3.1 folding. Iterating the string yields whole codepoints, so an
 * Arabic letter or a Japanese character is never cut in half; the continuation
 * lines pay one octet for their leading space.
 */
export function foldIcsLine(line: string): string {
  if (Buffer.byteLength(line, 'utf8') <= MAX_LINE_OCTETS) return line;

  const chunks: string[] = [];
  let current = '';
  let octets = 0;
  let limit = MAX_LINE_OCTETS;

  for (const character of line) {
    const size = Buffer.byteLength(character, 'utf8');
    if (octets + size > limit) {
      chunks.push(current);
      current = '';
      octets = 0;
      limit = MAX_LINE_OCTETS - FOLD_PREFIX.length;
    }
    current += character;
    octets += size;
  }
  if (current.length > 0) chunks.push(current);

  return chunks.join(`${CRLF}${FOLD_PREFIX}`);
}

/* --------------------------------------------------------------- builders */

/** FLT-23: one VEVENT per booked segment, with a deterministic UID each. */
export function buildFlightBookingIcs(input: FlightBookingIcsInput): string {
  const stamp = formatUtcTimestamp(input.now ?? new Date());
  const passengerNames = input.passengers
    .map((passenger) => passenger.name.trim())
    .filter((name) => name.length > 0)
    .join(', ');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  input.segments.forEach((segment, index) => {
    const departure = toDate(segment.departureUtc) ?? input.now ?? new Date();
    const arrival =
      toDate(segment.arrivalUtc) ?? new Date(departure.getTime() + DEFAULT_FLIGHT_MS);

    const from = segment.departureAirportId?.trim() ?? '';
    const to = segment.arrivalAirportId?.trim() ?? '';
    const flightNumber = segment.flightNumber?.trim() || 'Flight';
    const summary = `${flightNumber} ${from} → ${to}`.replace(/\s+/g, ' ').trim();

    const description = [
      `Reference: ${input.reference}`,
      segment.airlineName?.trim() ? `Airline: ${segment.airlineName.trim()}` : undefined,
      `Flight: ${flightNumber}`,
      from ? `From: ${from}` : undefined,
      to ? `To: ${to}` : undefined,
      segment.cabinClass ? `Cabin: ${segment.cabinClass}` : undefined,
      passengerNames ? `Passengers: ${passengerNames}` : undefined,
    ]
      .filter((line): line is string => Boolean(line))
      .join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:flight-${uidToken(input.reference)}-${index}@itinera.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${formatUtcTimestamp(departure)}`,
      `DTEND:${formatUtcTimestamp(arrival)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `LOCATION:${escapeIcsText(from)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');
  return serializeCalendar(lines);
}

/**
 * ITN-28: one VEVENT per day, so the calendar shows the whole trip.
 *
 * A day whose first activity carries `HH:mm` is timed: the event starts at that
 * wall-clock time and runs an hour. The time is floating (no `Z`, no TZID),
 * which is what RFC 5545 means by a local time: the itinerary has no zone for
 * an activity, and inventing UTC would move "10:00 at the Pyramids". Every
 * other day (no activities, or activities without a time) is all-day.
 */
export function buildItineraryIcs(input: ItineraryIcsInput): string {
  const stamp = formatUtcTimestamp(input.now ?? new Date());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(input.title)}`,
  ];

  const days = [...input.days].sort((left, right) => left.order - right.order);
  for (const day of days) {
    const date = isoDate(day.date);
    const city = day.city?.trim() ?? '';
    const activities = day.activities ?? [];
    const timed = activities
      .filter((activity) => activity.time !== undefined && HHMM_RE.test(activity.time.trim()))
      .sort((left, right) => (left.time ?? '').localeCompare(right.time ?? ''))[0];

    const agenda = activities
      .map((activity) => (activity.time ? `${activity.time} ${activity.name}` : activity.name))
      .join('; ');
    const description = [timed?.description, day.notes, agenda ? `Activities: ${agenda}` : undefined]
      .filter((line): line is string => Boolean(line))
      .join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:itinerary-${uidToken(input.id)}-day-${day.order}@itinera.local`,
      `DTSTAMP:${stamp}`,
    );

    if (timed) {
      const start = timed.time!.trim();
      lines.push(
        `DTSTART:${floatingStart(date, start)}`,
        `DTEND:${floatingEnd(date, start, DEFAULT_ACTIVITY_MINUTES)}`,
        `SUMMARY:${escapeIcsText(timed.name)}`,
      );
    } else {
      lines.push(
        `DTSTART;VALUE=DATE:${formatIcsDate(date)}`,
        `DTEND;VALUE=DATE:${formatIcsDate(addIcsDays(date, 1))}`,
        `SUMMARY:${escapeIcsText(city || input.title)}`,
      );
    }

    lines.push(
      `LOCATION:${escapeIcsText(city)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return serializeCalendar(lines);
}

/* ---------------------------------------------------------------- private */

function serializeCalendar(lines: readonly string[]): string {
  return `${lines.map(foldIcsLine).join(CRLF)}${CRLF}`;
}

/** `YYYY-MM-DD` from a calendar date or any Date/ISO instant, always UTC. */
function isoDate(value: Date | string): string {
  if (typeof value === 'string' && DATE_RE.test(value)) return value;
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toISOString().slice(0, 10);
}

function toDate(value: Date | string | undefined): Date | undefined {
  if (value === undefined) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** A reference or id as one UID token: stable, and free of `;`, `,` and spaces. */
function uidToken(value: string): string {
  return value.trim().replace(/[^A-Za-z0-9._-]+/g, '-');
}

/** `20271201T100000`: a floating local time, per RFC 5545 3.3.5. */
function floatingStart(date: string, time: string): string {
  return `${formatIcsDate(date)}T${time.replace(':', '')}00`;
}

/** The floating start plus its default duration, crossing midnight if needed. */
function floatingEnd(date: string, time: string, durationMinutes: number): string {
  const [hours, minutes] = time.split(':').map(Number);
  const total = hours * 60 + minutes + durationMinutes;
  const endDate = addIcsDays(date, Math.floor(total / 1440));
  const minuteOfDay = total % 1440;
  const endHours = String(Math.floor(minuteOfDay / 60)).padStart(2, '0');
  const endMinutes = String(minuteOfDay % 60).padStart(2, '0');
  return `${formatIcsDate(endDate)}T${endHours}${endMinutes}00`;
}
