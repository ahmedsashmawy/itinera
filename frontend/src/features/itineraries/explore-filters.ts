/**
 * ITN-21: `/itineraries/explore` URL contract. The home quick search sends
 * canonical `?search=` / `?country=`, while older bookmarks may use `?q=` /
 * `?countryCode=`; both are accepted and the canonical names are forwarded to
 * `GET /api/itineraries/public/search`.
 */
export interface ExploreFilters {
  search?: string;
  /** ISO country code, upper-case. */
  country?: string;
  /** City id from `GET /api/reference/cities`. */
  city?: string;
  minDays?: number;
  maxDays?: number;
  /** 1-based page; the backend serves 10 rows per page. */
  page: number;
}

export type ExploreSearchParams = Record<string, string | string[] | undefined>;

const MAX_DAY_FILTER = 60;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseDayCount(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_DAY_FILTER) return undefined;
  return parsed;
}

export function parseExploreFilters(params: ExploreSearchParams): {
  filters: ExploreFilters;
  durationError?: string;
} {
  const rawSearch = firstValue(params.search) ?? firstValue(params.q);
  const search = rawSearch?.trim().slice(0, 100) || undefined;

  const rawCountry = firstValue(params.country) ?? firstValue(params.countryCode);
  const country = rawCountry?.trim().toUpperCase();
  const normalizedCountry =
    country && /^[A-Z]{2}$/.test(country) ? country : undefined;

  const city = firstValue(params.city)?.trim() || undefined;
  const minDays = parseDayCount(firstValue(params.minDays));
  const maxDays = parseDayCount(firstValue(params.maxDays));

  const pageValue = Number(firstValue(params.page));
  const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;

  const filters: ExploreFilters = {
    search,
    country: normalizedCountry,
    city,
    minDays,
    maxDays,
    page,
  };

  const durationError =
    minDays !== undefined && maxDays !== undefined && minDays > maxDays
      ? 'Minimum days must be less than or equal to maximum days.'
      : undefined;

  return { filters, durationError };
}

/**
 * Canonical query for the explore route. Omits empty values and `page=1`, so a
 * filtered search and its first page share one URL.
 */
export function buildExploreSearchParams(
  filters: ExploreFilters,
  page = filters.page,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.country) params.set('country', filters.country);
  if (filters.city) params.set('city', filters.city);
  if (filters.minDays !== undefined) params.set('minDays', String(filters.minDays));
  if (filters.maxDays !== undefined) params.set('maxDays', String(filters.maxDays));
  if (Number.isInteger(page) && page > 1) params.set('page', String(page));
  return params;
}

/** `GET /api/itineraries/public/search` path for the parsed filters. */
export function publicSearchPath(filters: ExploreFilters): string {
  const query = buildExploreSearchParams(filters).toString();
  return query ? `/api/itineraries/public/search?${query}` : '/api/itineraries/public/search';
}

/** `/itineraries/explore` link that keeps every active filter. */
export function exploreHref(filters: ExploreFilters, page = filters.page): string {
  const query = buildExploreSearchParams(filters, page).toString();
  return query ? `/itineraries/explore?${query}` : '/itineraries/explore';
}
