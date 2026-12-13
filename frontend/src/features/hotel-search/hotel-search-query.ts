import type { HotelSort, SortOrder } from './search-params';

/** Re-exported from the canonical money helper so hotel code has one source of truth. */
export { PLATFORM_CURRENCY } from '@/lib/format/money';

export const DEFAULT_GUESTS = 2;
export const DEFAULT_ROOMS = 1;
export const MAX_GUESTS = 40;
export const MAX_ROOMS = 20;
/** The backend rejects longer stays (`MAX_STAY_NIGHTS` in hotel-booking.constants.ts). */
export const MAX_STAY_NIGHTS = 92;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const COUNTRY_CODE = /^[A-Z]{2}$/;

/** `GET /api/hotels/search` result row (`HotelSearchResult`, P6.md §4). Keyed by `id`. */
export interface HotelSearchResult {
  id: string;
  name: string;
  cityId: string;
  countryCode: string;
  priceMinor: number;
  ratingAvg: number;
  ratingCount: number;
  freeRoomCount: number;
  photo?: string;
}

export interface HotelSearchCriteria {
  cityId: string | null;
  countryCode: string | null;
  checkIn: string | null;
  checkOut: string | null;
  guests: number;
  rooms: number;
  minPriceMinor: number | null;
  maxPriceMinor: number | null;
  minRating: number | null;
  sort: HotelSort | null;
  order: SortOrder | null;
  page: number;
}

export type HotelSearchField =
  | 'location'
  | 'checkIn'
  | 'checkOut'
  | 'guests'
  | 'rooms'
  | 'minPriceMinor'
  | 'maxPriceMinor'
  | 'minRating';

export type HotelSearchErrors = Partial<Record<HotelSearchField, string>>;

export interface RawHotelSearchParams {
  cityId: string | null;
  countryCode: string | null;
  checkIn: string | null;
  checkOut: string | null;
  guests: number | null;
  rooms: number | null;
  minPriceMinor: number | null;
  maxPriceMinor: number | null;
  minRating: number | null;
  sort: HotelSort | null;
  order: SortOrder | null;
  page: number | null;
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** Turns parsed URL params into criteria with defaults applied (guests 2, rooms 1, page 1). */
export function normalizeCriteria(raw: RawHotelSearchParams): HotelSearchCriteria {
  return {
    cityId: blankToNull(raw.cityId),
    countryCode: blankToNull(raw.countryCode)?.toUpperCase() ?? null,
    checkIn: blankToNull(raw.checkIn),
    checkOut: blankToNull(raw.checkOut),
    guests: raw.guests ?? DEFAULT_GUESTS,
    rooms: raw.rooms ?? DEFAULT_ROOMS,
    minPriceMinor: raw.minPriceMinor,
    maxPriceMinor: raw.maxPriceMinor,
    minRating: raw.minRating,
    sort: raw.sort,
    order: raw.order,
    page: raw.page && raw.page > 0 ? raw.page : 1,
  };
}

/** True once the visitor has started a search (a place or a date is in the URL). */
export function hasSearchIntent(criteria: HotelSearchCriteria): boolean {
  return Boolean(criteria.cityId || criteria.countryCode || criteria.checkIn || criteria.checkOut);
}

export function isIsoDate(value: string | null | undefined): value is string {
  if (!value) return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
}

/**
 * The calendar date at UTC-12, the last time zone to leave a day. A check-in
 * before it is in the past in every hotel's time zone, so the server can block
 * it without ever rejecting a stay the backend (which uses the hotel's own
 * zone) would accept. The browser form uses the user's local date instead.
 */
export function earliestTodayAnywhere(now: Date = new Date()): string {
  return new Date(now.getTime() - 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Blocks requests the backend would reject with `400 VALIDATION_FAILED`
 * (HTL-11, HTL-12). `today` (YYYY-MM-DD) enables the "check-in cannot be in
 * the past" rule: the form passes the user's local date, `/hotels` passes
 * `earliestTodayAnywhere()`.
 */
export function validateHotelSearch(criteria: HotelSearchCriteria, today?: string): HotelSearchErrors {
  const errors: HotelSearchErrors = {};

  if (!criteria.cityId && !criteria.countryCode) {
    errors.location = 'Choose a city or a country to search in.';
  } else if (criteria.countryCode && !COUNTRY_CODE.test(criteria.countryCode)) {
    errors.location = 'Country must be a two-letter country code.';
  }

  if (!isIsoDate(criteria.checkIn)) {
    errors.checkIn = 'Choose a check-in date.';
  } else if (today && criteria.checkIn < today) {
    errors.checkIn = 'Check-in cannot be in the past.';
  }

  if (!isIsoDate(criteria.checkOut)) {
    errors.checkOut = 'Choose a check-out date.';
  } else if (isIsoDate(criteria.checkIn) && criteria.checkOut <= criteria.checkIn) {
    errors.checkOut = 'Check-out must be after check-in.';
  } else if (nightsBetween(criteria.checkIn, criteria.checkOut) > MAX_STAY_NIGHTS) {
    errors.checkOut = `A stay can be at most ${MAX_STAY_NIGHTS} nights.`;
  }

  if (!Number.isInteger(criteria.guests) || criteria.guests < 1) {
    errors.guests = 'At least one guest is needed.';
  }
  if (!Number.isInteger(criteria.rooms) || criteria.rooms < 1) {
    errors.rooms = 'At least one room is needed.';
  }

  if (criteria.minPriceMinor !== null && criteria.minPriceMinor < 0) {
    errors.minPriceMinor = 'Minimum price cannot be negative.';
  }
  if (criteria.maxPriceMinor !== null && criteria.maxPriceMinor < 0) {
    errors.maxPriceMinor = 'Maximum price cannot be negative.';
  }
  if (
    !errors.minPriceMinor &&
    !errors.maxPriceMinor &&
    criteria.minPriceMinor !== null &&
    criteria.maxPriceMinor !== null &&
    criteria.minPriceMinor > criteria.maxPriceMinor
  ) {
    errors.minPriceMinor = 'Minimum price cannot be higher than the maximum price.';
  }

  if (
    criteria.minRating !== null &&
    (!Number.isInteger(criteria.minRating) || criteria.minRating < 1 || criteria.minRating > 5)
  ) {
    errors.minRating = 'Minimum rating must be from 1 to 5.';
  }

  return errors;
}

/** Query string for `GET /api/hotels/search` (backend key names, nulls omitted). */
export function toBackendSearchQuery(criteria: HotelSearchCriteria): string {
  const params = new URLSearchParams();
  if (criteria.cityId) params.set('cityId', criteria.cityId);
  if (criteria.countryCode) params.set('countryCode', criteria.countryCode);
  if (criteria.checkIn) params.set('checkIn', criteria.checkIn);
  if (criteria.checkOut) params.set('checkOut', criteria.checkOut);
  params.set('guests', String(criteria.guests));
  params.set('rooms', String(criteria.rooms));
  if (criteria.minPriceMinor !== null) params.set('minPriceMinor', String(criteria.minPriceMinor));
  if (criteria.maxPriceMinor !== null) params.set('maxPriceMinor', String(criteria.maxPriceMinor));
  if (criteria.minRating !== null) params.set('minRating', String(criteria.minRating));
  if (criteria.sort) params.set('sort', criteria.sort);
  if (criteria.order) params.set('order', criteria.order);
  params.set('page', String(criteria.page));
  return params.toString();
}

/** Deep link that lets `/hotels/[id]` preload live rooms for the same stay (P6.md §4). */
export function hotelDetailHref(
  hotelId: string,
  stay: Pick<HotelSearchCriteria, 'checkIn' | 'checkOut' | 'guests' | 'rooms'>,
): string {
  const params = new URLSearchParams();
  if (stay.checkIn) params.set('checkIn', stay.checkIn);
  if (stay.checkOut) params.set('checkOut', stay.checkOut);
  params.set('guests', String(stay.guests));
  params.set('rooms', String(stay.rooms));
  return `/hotels/${encodeURIComponent(hotelId)}?${params.toString()}`;
}

/**
 * Stored media URLs may carry the backend origin (`http://localhost:3000/uploads/...`
 * or a Render host). Reduce them to the same-origin `/uploads/...` rewrite.
 */
export function normalizeUploadUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed, 'https://itinera.local');
    const uploadsAt = parsed.pathname.indexOf('/uploads/');
    if (uploadsAt >= 0) return parsed.pathname.slice(uploadsAt);
    if (parsed.origin === 'https://itinera.local') return parsed.pathname;
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/** `YYYY-MM-DD` for a local calendar date. */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local `Date` for a `YYYY-MM-DD` calendar date (no UTC shift). */
export function parseIsoDate(value: string | null | undefined): Date | undefined {
  if (!isIsoDate(value)) return undefined;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Nights in the half-open stay `[checkIn, checkOut)`; 0 when the range is invalid. */
export function nightsBetween(checkIn: string | null | undefined, checkOut: string | null | undefined): number {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) return 0;
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.max(0, Math.round((utc(checkOut) - utc(checkIn)) / 86_400_000));
}
