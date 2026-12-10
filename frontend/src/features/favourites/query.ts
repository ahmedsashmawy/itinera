import { isFavouriteTargetType, type FavouriteTargetType } from './types';

type RawSearchParams = Record<string, string | string[] | undefined>;

export interface FavouritesQuery {
  page: number;
  type?: FavouriteTargetType;
}

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return typeof value === 'string' ? value : '';
}

/** Reads `?page=` and `?type=hotel|itinerary`; anything else falls back to page 1, all types. */
export function parseFavouritesQuery(params: RawSearchParams): FavouritesQuery {
  const parsedPage = Number.parseInt(firstParam(params.page), 10);
  const rawType = firstParam(params.type);
  return {
    page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
    type: isFavouriteTargetType(rawType) ? rawType : undefined,
  };
}

/** `/favourites` plus only the non-default params, for links and the ACC-10 return path. */
export function favouritesHref({ page, type }: FavouritesQuery): string {
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `/favourites?${qs}` : '/favourites';
}

/** Backend list path; always sends `page`, and `type` only when filtering. */
export function favouritesListPath(page = 1, type?: FavouriteTargetType): string {
  const params = new URLSearchParams({ page: String(page) });
  if (type) params.set('type', type);
  return `/api/favourites?${params.toString()}`;
}
