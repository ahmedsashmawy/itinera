/** Calendar-date helpers for itinerary days (`YYYY-MM-DD`, no time zone). */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function addCalendarDays(isoDate: string, days: number): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function formatCalendarDate(
  isoDate: string,
  options: Intl.DateTimeFormatOptions = { weekday: 'short', day: '2-digit', month: 'short' },
  locale = 'en-US',
): string {
  if (!isIsoDate(isoDate)) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

export function formatCalendarRange(from: string, to: string): string {
  if (from === to) return formatCalendarDate(from);
  return `${formatCalendarDate(from)} – ${formatCalendarDate(to)}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
