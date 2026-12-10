import { apiFetch } from '@/lib/api/client';
import { favouritesListPath } from './query';
import type {
  FavouriteDeleteResponse,
  FavouriteListResponse,
  FavouriteTargetType,
  FavouriteView,
} from './types';

/** The backend pages favourites 10 at a time; never walk more than this many pages. */
const MAX_LOOKUP_PAGES = 50;

export function listFavourites(page = 1, type?: FavouriteTargetType): Promise<FavouriteListResponse> {
  return apiFetch<FavouriteListResponse>(favouritesListPath(page, type));
}

export function createFavourite(
  targetType: FavouriteTargetType,
  targetId: string,
): Promise<FavouriteView> {
  return apiFetch<FavouriteView>('/api/favourites', {
    method: 'POST',
    body: JSON.stringify({ targetType, targetId }),
  });
}

/** Takes the favourite record `id`, never the hotel or itinerary id. */
export function deleteFavourite(favouriteId: string): Promise<FavouriteDeleteResponse> {
  return apiFetch<FavouriteDeleteResponse>(`/api/favourites/${encodeURIComponent(favouriteId)}`, {
    method: 'DELETE',
  });
}

/**
 * There is no "is this saved?" endpoint, so the toggle reads the caller's
 * favourites of one type page by page until it finds the target. Returns the
 * favourite record id, or `null` when the target is not saved.
 */
export async function findFavouriteId(
  targetType: FavouriteTargetType,
  targetId: string,
): Promise<string | null> {
  let page = 1;
  let totalPages = 1;
  do {
    const result = await listFavourites(page, targetType);
    const match = result.data.find(
      (row) => row.targetType === targetType && row.targetId === targetId,
    );
    if (match) return match.id;
    totalPages = Math.min(result.meta?.totalPages ?? 1, MAX_LOOKUP_PAGES);
    page += 1;
  } while (page <= totalPages);
  return null;
}
