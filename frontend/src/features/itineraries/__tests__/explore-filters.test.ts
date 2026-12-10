import { describe, expect, it } from 'vitest';
import {
  buildExploreSearchParams,
  exploreHref,
  parseExploreFilters,
  publicSearchPath,
} from '../explore-filters';

describe('exploreFilters', () => {
  it('reads canonical search and country params', () => {
    const { filters, durationError } = parseExploreFilters({
      search: '  tokyo  ',
      country: 'jp',
      city: 'c-tyo',
      minDays: '2',
      maxDays: '6',
      page: '2',
    });

    expect(durationError).toBeUndefined();
    expect(filters).toEqual({
      search: 'tokyo',
      country: 'JP',
      city: 'c-tyo',
      minDays: 2,
      maxDays: 6,
      page: 2,
    });
  });

  it('accepts old q and countryCode aliases for bookmarked links', () => {
    const { filters } = parseExploreFilters({ q: 'cairo', countryCode: 'eg' });
    expect(filters.search).toBe('cairo');
    expect(filters.country).toBe('EG');
    expect(filters.page).toBe(1);
  });

  it('drops an unknown country instead of forwarding junk', () => {
    const { filters } = parseExploreFilters({ country: 'EGYPT' });
    expect(filters.country).toBeUndefined();
  });

  it('blocks a minimum greater than the maximum', () => {
    const { durationError } = parseExploreFilters({ minDays: '7', maxDays: '3' });
    expect(durationError).toMatch(/minimum days/i);
  });

  it('ignores out-of-range, zero and non-integer day counts', () => {
    const { filters, durationError } = parseExploreFilters({
      minDays: '2.5',
      maxDays: '90',
    });
    expect(filters.minDays).toBeUndefined();
    expect(filters.maxDays).toBeUndefined();
    expect(durationError).toBeUndefined();

    const zero = parseExploreFilters({ minDays: '0', maxDays: '0' });
    expect(zero.filters.minDays).toBeUndefined();
    expect(zero.filters.maxDays).toBeUndefined();
    expect(zero.durationError).toBeUndefined();
  });

  it('omits empty values and page 1 from the canonical query', () => {
    const query = buildExploreSearchParams(
      { search: 'tokyo', page: 1 },
      1,
    );
    expect(query.toString()).toBe('search=tokyo');
    expect(publicSearchPath({ search: 'tokyo', page: 1 })).toBe(
      '/api/itineraries/public/search?search=tokyo',
    );
    expect(publicSearchPath({ page: 1 })).toBe('/api/itineraries/public/search');
  });

  it('keeps every active filter when paginating', () => {
    const filters = {
      search: 'cairo',
      country: 'EG',
      city: 'c-cai',
      minDays: 1,
      maxDays: 4,
      page: 1,
    };
    const href = exploreHref(filters, 3);
    expect(href).toContain('/itineraries/explore?');
    expect(href).toContain('search=cairo');
    expect(href).toContain('country=EG');
    expect(href).toContain('city=c-cai');
    expect(href).toContain('minDays=1');
    expect(href).toContain('maxDays=4');
    expect(href).toContain('page=3');
  });
});
