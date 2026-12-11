const LOCAL_INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * GEN-06: a notification's `effectiveDate` is shown as the wall clock it was
 * written in, never converted to the reader's zone. A flight schedule change
 * arrives as the departure airport's local time with its offset
 * (`2027-12-01T11:00:00+02:00` -> `1 Dec 2027, 11:00 (UTC+02:00)`); a hotel
 * check-in arrives as a plain date. Anything else is shown as given.
 */
export function formatEffectiveDate(value: string, locale = 'en-GB'): string {
  const instant = LOCAL_INSTANT.exec(value);
  if (instant) {
    const [, year, month, day, hour, minute, offset] = instant;
    // Build the wall clock in UTC and format it in UTC, so no zone shifts it.
    const wallClock = new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute));
    const text = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: 'UTC',
    }).format(wallClock);
    return `${text} (${offset === 'Z' ? 'UTC' : `UTC${offset}`})`;
  }

  const date = PLAIN_DATE.exec(value);
  if (date) {
    const [, year, month, day] = date;
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(+year, +month - 1, +day)));
  }
  return value;
}
