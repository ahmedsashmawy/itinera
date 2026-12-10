import type { PagedResponse } from '@/lib/api/types';

/** BON-02 contracts, verified against `backend/src/modules/favourites/favourites.service.ts`. */
export type FavouriteTargetType = 'hotel' | 'itinerary';

export interface FavouriteHotelSummary {
  name: string;
  cityId: string;
  countryCode: string;
  starClass: number;
  ratingAvg: number;
  photo: string | null;
}

export interface FavouriteItinerarySummary {
  title: string;
  countries: string[];
  startDate: string;
  dayCount: number;
  visibility: string;
}

/**
 * `id` is the favourite record (what `DELETE /api/favourites/:id` takes), not the
 * hotel or itinerary. `target` is `null` once a hotel is deactivated or an
 * itinerary turns private, is hidden, or its owner is deactivated.
 */
export interface FavouriteView {
  id: string;
  targetType: FavouriteTargetType;
  targetId: string;
  target: FavouriteHotelSummary | FavouriteItinerarySummary | null;
  createdAt: string;
}

export type FavouriteListResponse = PagedResponse<FavouriteView>;

export interface FavouriteDeleteResponse {
  id: string;
  deleted: true;
}

export function isFavouriteTargetType(value: unknown): value is FavouriteTargetType {
  return value === 'hotel' || value === 'itinerary';
}

