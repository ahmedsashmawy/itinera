const WALL_CLOCK_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function isWallClock(value: string): boolean {
  return WALL_CLOCK_PATTERN.test(value);
}

/**
 * GEN-06 / FLT-03: the offset (ms) that `timeZone` has from UTC at `instant`.
 * Uses `Intl` so no external timezone dependency is needed in the browser.
 */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);

  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }

  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );

  return asUtc - instant.getTime();
}

/**
 * Converts an airport wall-clock value (`YYYY-MM-DDTHH:mm`, exactly what a
 * `datetime-local` input emits) in an IANA zone into the UTC instant the
 * backend stores. Returns `null` for malformed values or unknown zones.
 */
export function wallClockToUtc(value: string, timeZone: string): Date | null {
  const match = WALL_CLOCK_PATTERN.exec(value);
  if (!match || !timeZone) return null;

  const [, year, month, day, hour, minute] = match;
  const guess = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  );

  try {
    let candidate = guess - zoneOffsetMs(new Date(guess), timeZone);
    const refinedOffset = zoneOffsetMs(new Date(candidate), timeZone);
    if (refinedOffset !== zoneOffsetMs(new Date(guess), timeZone)) {
      candidate = guess - refinedOffset;
    }
    const result = new Date(candidate);
    return Number.isNaN(result.getTime()) ? null : result;
  } catch {
    // `Intl` throws a RangeError for an unknown IANA zone.
    return null;
  }
}

/**
 * FLT-03 / GEN-06: real flight duration in minutes between two airport wall
 * clocks, or `null` when the values or zones are unusable. The difference must
 * be taken in UTC: CAI 10:00 → JFK 14:00 is 11 hours, not 4.
 */
export function flightDurationMinutes(
  departureLocal: string,
  departureTimeZone: string,
  arrivalLocal: string,
  arrivalTimeZone: string,
): number | null {
  const departure = wallClockToUtc(departureLocal, departureTimeZone);
  const arrival = wallClockToUtc(arrivalLocal, arrivalTimeZone);
  if (!departure || !arrival) return null;
  const minutes = Math.round((arrival.getTime() - departure.getTime()) / 60000);
  return minutes > 0 ? minutes : null;
}

/**
 * FLT-03: arrival must be strictly after departure when both wall clocks are
 * compared as UTC instants, not as local strings.
 */
export function arrivalAfterDeparture(
  departureLocal: string,
  departureTimeZone: string,
  arrivalLocal: string,
  arrivalTimeZone: string,
): boolean {
  const departure = wallClockToUtc(departureLocal, departureTimeZone);
  const arrival = wallClockToUtc(arrivalLocal, arrivalTimeZone);
  if (!departure || !arrival) return false;
  return arrival.getTime() > departure.getTime();
}
