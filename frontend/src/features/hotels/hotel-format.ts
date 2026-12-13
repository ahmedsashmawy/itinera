import type { KiboGalleryImage } from '@/components/kibo/image-zoom';
import type { CancellationTier, HotelView } from './hotel-types';

/** Re-exported from the canonical money helper so hotel code has one source of truth. */
export { PLATFORM_CURRENCY } from '@/lib/format/money';

/** HTL-02 / HTL-08: the backend rejects stays and status windows longer than this. */
export const MAX_STAY_NIGHTS = 92;

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * GEN-08: uploads come back as `http://localhost:3000/uploads/...` or a Render origin.
 * Rewrite them to the same-origin `/uploads/...` path served by the Next.js rewrite.
 * Other absolute URLs (seed imagery on a CDN) are kept as they are.
 */
export function normalizeMediaUrl(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value, 'https://x.local');
    if (parsed.pathname.startsWith('/uploads/')) return parsed.pathname;
    if (parsed.origin === 'https://x.local') return `${parsed.pathname}${parsed.search}`;
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Builds the `<KiboImageZoom images={...} />` gallery from the hotel's photo list. */
export function toGalleryImages(hotel: Pick<HotelView, 'name' | 'photos'>): KiboGalleryImage[] {
  const sources = hotel.photos
    .map((photo) => normalizeMediaUrl(photo))
    .filter((src): src is string => Boolean(src));
  return sources.map((src, index) => ({
    src,
    alt:
      sources.length > 1
        ? `${hotel.name}, photo ${index + 1} of ${sources.length}`
        : `${hotel.name}, photo`,
  }));
}

export function isCalendarDate(value: string | undefined | null): value is string {
  if (!value || !CALENDAR_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Nights in the half-open stay `[checkIn, checkOut)`. */
export function nightsBetween(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Math.round((end - start) / DAY_MS);
}

export interface StaySearchParams {
  /** Both dates, or neither: the backend refuses a single date (HTL-02). */
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
  /** Why dates in the link were ignored, in words a traveler can act on. */
  issue?: string;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

function positiveInt(value: string | undefined, max: number): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return parsed >= 1 && parsed <= max ? parsed : undefined;
}

/**
 * Reads `?checkIn=&checkOut=&guests=&rooms=` (P6 search deep links) and keeps the
 * dates only when they can be sent together. Past check-in is left to the backend,
 * which knows the hotel's time zone.
 */
export function parseStaySearchParams(
  params: Record<string, string | string[] | undefined>,
): StaySearchParams {
  const checkIn = firstValue(params.checkIn);
  const checkOut = firstValue(params.checkOut);
  const guests = positiveInt(firstValue(params.guests), 50);
  const rooms = positiveInt(firstValue(params.rooms), 20);
  const base: StaySearchParams = {
    ...(guests ? { guests } : {}),
    ...(rooms ? { rooms } : {}),
  };

  if (!checkIn && !checkOut) return base;
  if (!checkIn || !checkOut) {
    return { ...base, issue: 'Choose both a check-in and a check-out date to see free rooms.' };
  }
  if (!isCalendarDate(checkIn) || !isCalendarDate(checkOut)) {
    return { ...base, issue: 'The dates in this link are not valid calendar dates.' };
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) {
    return { ...base, issue: 'Check-out must be after check-in.' };
  }
  if (nights > MAX_STAY_NIGHTS) {
    return { ...base, issue: `A stay can be at most ${MAX_STAY_NIGHTS} nights.` };
  }
  return { ...base, checkIn, checkOut };
}

export interface CancellationTierRow {
  daysBefore: number;
  refundPercent: number;
  /** Plain-language window, e.g. "7 to 13 days before check-in". */
  window: string;
}

/**
 * HTL-10 with the FLT-09 rule: the tier with the largest `daysBefore` that does not
 * exceed the days remaining applies; when none fits the refund is 0%.
 */
export function describeCancellationTiers(tiers: readonly CancellationTier[]): {
  rows: CancellationTierRow[];
  /** Notice shorter than the smallest threshold (0% refund), when one exists. */
  noRefundWindow?: string;
} {
  const sorted = [...tiers].sort((a, b) => b.daysBefore - a.daysBefore);
  const rows = sorted.map((tier, index) => {
    const upper = index === 0 ? undefined : sorted[index - 1].daysBefore - 1;
    let window: string;
    if (upper === undefined) {
      window =
        tier.daysBefore === 0
          ? 'Any time before check-in'
          : `${pluralDays(tier.daysBefore)} or more before check-in`;
    } else if (upper === tier.daysBefore) {
      window = tier.daysBefore === 0 ? 'On the day of check-in' : `${pluralDays(tier.daysBefore)} before check-in`;
    } else {
      window = `${tier.daysBefore} to ${pluralDays(upper)} before check-in`;
    }
    return { ...tier, window };
  });

  // Cancelling is only possible before the check-in date (HTL-21), so the uncovered
  // window is 1 day up to the smallest threshold, when that threshold is above 1.
  const smallest = sorted.at(-1)?.daysBefore;
  const noRefundWindow =
    smallest !== undefined && smallest > 1
      ? smallest === 2
        ? '1 day before check-in'
        : `1 to ${pluralDays(smallest - 1)} before check-in`
      : undefined;

  return { rows, ...(noRefundWindow ? { noRefundWindow } : {}) };
}

function pluralDays(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

/** `cairo` -> `Cairo`, `new_york` -> `New York` when no reference name is at hand. */
export function humanizeCityId(cityId: string): string {
  return cityId
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** ISO 3166 code to an English country name, falling back to the code itself. */
export function countryName(countryCode: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(countryCode.toUpperCase()) ?? countryCode;
  } catch {
    return countryCode;
  }
}

export function starClassLabel(starClass: number): string {
  return `${starClass}-star hotel`;
}

export function formatRating(ratingAvg: number, ratingCount: number): string {
  if (ratingCount <= 0) return 'No reviews yet';
  return `${ratingAvg.toFixed(1)} out of 5 · ${ratingCount} ${ratingCount === 1 ? 'review' : 'reviews'}`;
}
