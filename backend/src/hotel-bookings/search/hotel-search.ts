import { HotelFailure } from '../hotel-failure';
import { RATING_MAX, RATING_MIN } from '../hotel-booking.constants';

/**
 * HTL-11 and HTL-12 as pure functions over data already loaded: the hotels in
 * the city or country, and each one's free rooms from `availableRoomsByHotel`.
 * No query and no definition of "occupied" lives here.
 */

export interface FreeRoom {
  maxOccupancy: number;
  pricePerNightMinor: number;
}

export interface SearchCandidate {
  hotelId: string;
  ratingAvg: number;
  ratingCount: number;
  freeRooms: readonly FreeRoom[];
}

export const HOTEL_SORTS = ['price', 'rating'] as const;
export type HotelSort = (typeof HOTEL_SORTS)[number];
export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export interface SearchCriteria {
  guests: number;
  /** HTL-11: default 1. */
  rooms: number;
  /** HTL-12: inclusive bounds on the cheapest qualifying room's nightly price. */
  minPriceMinor?: number;
  maxPriceMinor?: number;
  /** HTL-12: 1-5; unrated hotels are excluded when set. */
  minRating?: number;
  sort?: HotelSort;
  order?: SortOrder;
}

export interface SearchMatch {
  hotelId: string;
  /** Nightly price of the cheapest qualifying room. */
  priceMinor: number;
  ratingAvg: number;
  ratingCount: number;
  freeRoomCount: number;
}

/**
 * A free room qualifies when it can be one of `roomCount` free rooms whose
 * combined maximum occupancy covers `guests`. Pairing it with the largest of
 * the other free rooms is the best case, so that is the only set checked.
 * Returns the qualifying rooms; empty means the hotel does not qualify.
 */
export function qualifyingRooms<T extends FreeRoom>(freeRooms: readonly T[], roomCount: number, guests: number): T[] {
  if (roomCount < 1 || freeRooms.length < roomCount) return [];
  const byOccupancy = [...freeRooms].sort((a, b) => b.maxOccupancy - a.maxOccupancy);
  const topSum = (n: number, skip: T) =>
    byOccupancy
      .filter((room) => room !== skip)
      .slice(0, n)
      .reduce((sum, room) => sum + room.maxOccupancy, 0);
  return freeRooms.filter((room) => room.maxOccupancy + topSum(roomCount - 1, room) >= guests);
}

export function assertSearchCriteria(criteria: SearchCriteria): void {
  const { guests, rooms, minPriceMinor, maxPriceMinor, minRating } = criteria;
  if (!Number.isInteger(guests) || guests < 1) throw HotelFailure.validation('guests', 'must be a whole number, 1 or more');
  if (!Number.isInteger(rooms) || rooms < 1) throw HotelFailure.validation('rooms', 'must be a whole number, 1 or more');
  if (minPriceMinor !== undefined && maxPriceMinor !== undefined && minPriceMinor > maxPriceMinor) {
    throw HotelFailure.validation('minPriceMinor', 'cannot be greater than maxPriceMinor');
  }
  if (minRating !== undefined && (minRating < RATING_MIN || minRating > RATING_MAX)) {
    throw HotelFailure.validation('minRating', `must be from ${RATING_MIN} to ${RATING_MAX}`);
  }
}

/** Qualify, filter and sort. Pagination is applied by the caller with P1's helper. */
export function rankHotels(candidates: readonly SearchCandidate[], criteria: SearchCriteria): SearchMatch[] {
  assertSearchCriteria(criteria);
  const { guests, rooms, minPriceMinor, maxPriceMinor, minRating } = criteria;

  const matches: SearchMatch[] = [];
  for (const hotel of candidates) {
    const qualifying = qualifyingRooms(hotel.freeRooms, rooms, guests);
    if (qualifying.length === 0) continue;
    const priceMinor = Math.min(...qualifying.map((room) => room.pricePerNightMinor));
    if (minPriceMinor !== undefined && priceMinor < minPriceMinor) continue;
    if (maxPriceMinor !== undefined && priceMinor > maxPriceMinor) continue;
    if (minRating !== undefined && (hotel.ratingCount === 0 || hotel.ratingAvg < minRating)) continue;
    matches.push({
      hotelId: hotel.hotelId,
      priceMinor,
      ratingAvg: hotel.ratingAvg,
      ratingCount: hotel.ratingCount,
      freeRoomCount: hotel.freeRooms.length,
    });
  }

  const sort = criteria.sort ?? 'price';
  // Cheapest first for price, best first for rating, unless the client says otherwise.
  const order = criteria.order ?? (sort === 'price' ? 'asc' : 'desc');
  const direction = order === 'asc' ? 1 : -1;
  const key = (m: SearchMatch) => (sort === 'price' ? m.priceMinor : m.ratingAvg);
  // hotelId breaks ties so pages are stable between requests.
  return matches.sort((a, b) => direction * (key(a) - key(b)) || a.hotelId.localeCompare(b.hotelId));
}
