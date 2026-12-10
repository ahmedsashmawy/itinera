import { describe, expect, it } from 'vitest';
import { favouritesHref, favouritesListPath, parseFavouritesQuery } from '../query';

describe('favourites query helpers', () => {
  it('parses page and type, ignoring bad values', () => {
    expect(parseFavouritesQuery({ page: '3', type: 'hotel' })).toEqual({ page: 3, type: 'hotel' });
    expect(parseFavouritesQuery({ page: '0', type: 'flight' })).toEqual({ page: 1, type: undefined });
    expect(parseFavouritesQuery({ page: ['2', '5'], type: ['itinerary'] })).toEqual({
      page: 2,
      type: 'itinerary',
    });
    expect(parseFavouritesQuery({})).toEqual({ page: 1, type: undefined });
  });

  it('builds clean page links and backend paths', () => {
    expect(favouritesHref({ page: 1 })).toBe('/favourites');
    expect(favouritesHref({ page: 2, type: 'hotel' })).toBe('/favourites?type=hotel&page=2');
    expect(favouritesListPath(1)).toBe('/api/favourites?page=1');
    expect(favouritesListPath(4, 'itinerary')).toBe('/api/favourites?page=4&type=itinerary');
  });
});
