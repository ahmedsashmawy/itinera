/**
 * GEN-06: Render UTC instants strictly inside the returned IANA airport/hotel
 * timeZone. Never display raw UTC clocks to travelers without zone context.
 */
export function formatInTimeZone(
  utcIso: string | Date,
  timeZone: string,
  variant: 'time' | 'datetime' | 'date' | 'shortTimeZone' = 'datetime',
  locale = 'en-US',
): string {
  // Seeded/legacy rows can carry a missing or malformed timestamp. Fall back
  // instead of rendering "undefined"/"Invalid Date" (or throwing downstream).
  if (utcIso === null || utcIso === undefined || utcIso === '') return '—';
  const date = typeof utcIso === 'string' ? new Date(utcIso) : utcIso;
  if (Number.isNaN(date.getTime())) return '—';

  const zone = timeZone || 'UTC';

  if (variant === 'time') {
    return new Intl.DateTimeFormat(locale, {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
  }

  if (variant === 'date') {
    return new Intl.DateTimeFormat(locale, {
      timeZone: zone,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(date);
  }

  if (variant === 'shortTimeZone') {
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone: zone,
      timeZoneName: 'short',
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? zone;
  }

  return new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  }).format(date);
}

/**
 * Human relative label for a UTC instant, e.g. "3 hours ago" / "in 2 days".
 * Mirrors `formatInTimeZone`'s tolerance for missing or malformed values.
 * Callers that render on both server and client should pass a fixed `now`
 * (or defer to the client) to avoid a hydration mismatch.
 */
export function formatRelativeTime(
  utcIso: string | Date,
  now: number | Date = Date.now(),
  locale = 'en-US',
): string {
  if (utcIso === null || utcIso === undefined || utcIso === '') return '—';
  const date = typeof utcIso === 'string' ? new Date(utcIso) : utcIso;
  if (Number.isNaN(date.getTime())) return '—';
  const nowMs = typeof now === 'number' ? now : now.getTime();
  if (Number.isNaN(nowMs)) return '—';

  const diffSeconds = (date.getTime() - nowMs) / 1000;
  const absSeconds = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  if (absSeconds < 60) return rtf.format(Math.round(diffSeconds), 'second');
  if (absSeconds < 3_600) return rtf.format(Math.round(diffSeconds / 60), 'minute');
  if (absSeconds < 86_400) return rtf.format(Math.round(diffSeconds / 3_600), 'hour');
  if (absSeconds < 604_800) return rtf.format(Math.round(diffSeconds / 86_400), 'day');
  if (absSeconds < 2_592_000) return rtf.format(Math.round(diffSeconds / 604_800), 'week');
  if (absSeconds < 31_536_000) return rtf.format(Math.round(diffSeconds / 2_592_000), 'month');
  return rtf.format(Math.round(diffSeconds / 31_536_000), 'year');
}

export function formatDuration(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) return '0m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/**
 * True only for a real calendar date in `YYYY-MM-DD` (rejects impossible days
 * such as `2027-02-30` or `2027-13-01`).
 */
export function isIsoDate(value: string | null | undefined): value is string {
  const match = value ? ISO_DATE_RE.exec(value) : null;
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Local calendar date formatted as `YYYY-MM-DD` (no UTC shift). */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local `Date` for a valid `YYYY-MM-DD` calendar date (no UTC shift). */
export function parseIsoDate(value: string | null | undefined): Date | undefined {
  if (!isIsoDate(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Nights in the half-open stay `[checkIn, checkOut)`; 0 when invalid or reversed. */
export function nightsBetween(
  checkIn: string | null | undefined,
  checkOut: string | null | undefined,
): number {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) return 0;
  const utc = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.max(0, Math.round((utc(checkOut) - utc(checkIn)) / DAY_MS));
}
