const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses a 'YYYY-MM-DD' calendar date. Rejects dates like 2026-02-30, which JS would silently roll into March. */
export function parseCalendarDate(value: string): number {
  const ms = ISO_DATE.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid calendar date: ${value}`);
  }
  return ms;
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    parseCalendarDate(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * The nights of a stay: check-in inclusive, check-out exclusive.
 * Arithmetic is in UTC on purpose: these are calendar dates, and UTC has no DST jumps.
 */
export function expandNights(checkIn: string, checkOut: string): string[] {
  const start = parseCalendarDate(checkIn);
  const end = parseCalendarDate(checkOut);
  const nights: string[] = [];
  for (let t = start; t < end; t += DAY_MS) {
    nights.push(new Date(t).toISOString().slice(0, 10));
  }
  return nights;
}

/** Today's calendar date in the hotel's IANA zone, e.g. 'Africa/Cairo'. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * The hotel's wall clock as 'YYYY-MM-DDTHH:mm'. Compared as a string against a
 * local check-out date and time, so no local-to-UTC conversion is needed.
 */
export function localDateTimeIn(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseCalendarDate(to) - parseCalendarDate(from)) / DAY_MS);
}

/** An availability window or blocked range on a room (`data-model.md` 11). */
export interface DateRange {
  from: string;
  to: string;
}

/**
 * Whether a range contains the night starting on `night`.
 * ISO dates compare correctly as strings.
 *
 * OQ-9 (data-model.md) is still open: the proposal is `from` inclusive, `to`
 * exclusive, matching a stay's check-out. This is the only place that decides
 * it, and P5's non-overlap check (HTL-04) must use the same convention.
 */
export function rangeContainsNight(range: DateRange, night: string): boolean {
  return range.from <= night && night < range.to;
}
