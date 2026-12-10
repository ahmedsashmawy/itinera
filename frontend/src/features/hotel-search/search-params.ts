import {
  createLoader,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs/server';

/**
 * HTL-11 / HTL-12 URL contract for `/hotels`. The keys match the backend's
 * `SearchHotelsQueryDto` so a search URL maps 1:1 onto `GET /api/hotels/search`,
 * and the home page quick search (`cityId`, `checkIn`, `checkOut`, `guests`) deep-links in.
 *
 * Imported from `nuqs/server` so the same parsers serve the Server Component
 * page (`loadHotelSearchParams`) and the client form (`useQueryStates`).
 */
export const HOTEL_SORTS = ['price', 'rating'] as const;
export const SORT_ORDERS = ['asc', 'desc'] as const;

export type HotelSort = (typeof HOTEL_SORTS)[number];
export type SortOrder = (typeof SORT_ORDERS)[number];

export const hotelSearchParsers = {
  cityId: parseAsString,
  countryCode: parseAsString,
  checkIn: parseAsString,
  checkOut: parseAsString,
  guests: parseAsInteger,
  rooms: parseAsInteger,
  minPriceMinor: parseAsInteger,
  maxPriceMinor: parseAsInteger,
  minRating: parseAsInteger,
  sort: parseAsStringLiteral(HOTEL_SORTS),
  order: parseAsStringLiteral(SORT_ORDERS),
  page: parseAsInteger,
};

export const loadHotelSearchParams = createLoader(hotelSearchParsers);
