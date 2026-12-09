import { describe, expect, it } from 'vitest';
import {
  earliestTodayAnywhere,
  hotelDetailHref,
  nightsBetween,
  normalizeCriteria,
  normalizeUploadUrl,
  toBackendSearchQuery,
  validateHotelSearch,
  type HotelSearchCriteria,
  type RawHotelSearchParams,
} from '../hotel-search-query';

const EMPTY_RAW: RawHotelSearchParams = {
  cityId: null,
  countryCode: null,
  checkIn: null,
  checkOut: null,
  guests: null,
  rooms: null,
  minPriceMinor: null,
  maxPriceMinor: null,
  minRating: null,
  sort: null,
  order: null,
  page: null,
};

function criteria(overrides: Partial<HotelSearchCriteria> = {}): HotelSearchCriteria {
  return {
    ...normalizeCriteria(EMPTY_RAW),
    cityId: 'cairo',
    checkIn: '2027-01-10',
    checkOut: '2027-01-13',
    ...overrides,
  };
}

describe('normalizeCriteria', () => {
  it('applies defaults (2 guests, 1 room, page 1) and uppercases the country', () => {
    const result = normalizeCriteria({ ...EMPTY_RAW, countryCode: ' eg ', page: 0 });
    expect(result).toMatchObject({ countryCode: 'EG', guests: 2, rooms: 1, page: 1, cityId: null });
  });
});

describe('validateHotelSearch (HTL-11 / HTL-12)', () => {
  it('accepts a complete search', () => {
    expect(validateHotelSearch(criteria(), '2027-01-01')).toEqual({});
  });

  it('requires a city or a country (backend 400 otherwise)', () => {
    expect(validateHotelSearch(criteria({ cityId: null, countryCode: null })).location).toMatch(/city or a country/);
    expect(validateHotelSearch(criteria({ cityId: null, countryCode: 'EG' }))).toEqual({});
  });

  it('rejects a country code that is not two upper-case letters', () => {
    expect(validateHotelSearch(criteria({ cityId: null, countryCode: 'EGY' })).location).toBeDefined();
  });

  it('blocks check-out on or before check-in', () => {
    expect(validateHotelSearch(criteria({ checkOut: '2027-01-10' })).checkOut).toMatch(/after check-in/);
    expect(validateHotelSearch(criteria({ checkOut: '2027-01-09' })).checkOut).toMatch(/after check-in/);
  });

  it('caps a stay at 92 nights like the backend', () => {
    // 2027-01-10 + 92 nights = 2027-04-12.
    expect(validateHotelSearch(criteria({ checkOut: '2027-04-12' })).checkOut).toBeUndefined();
    expect(validateHotelSearch(criteria({ checkOut: '2027-04-13' })).checkOut).toMatch(/at most 92 nights/);
  });

  it('blocks a past check-in only when today is given', () => {
    expect(validateHotelSearch(criteria(), '2027-02-01').checkIn).toMatch(/past/);
    expect(validateHotelSearch(criteria()).checkIn).toBeUndefined();
  });

  it('rejects impossible calendar dates', () => {
    expect(validateHotelSearch(criteria({ checkIn: '2027-02-30' })).checkIn).toBeDefined();
  });

  it('blocks a minimum price above the maximum (inclusive bounds allow equal)', () => {
    expect(validateHotelSearch(criteria({ minPriceMinor: 20000, maxPriceMinor: 10000 })).minPriceMinor).toMatch(
      /higher than the maximum/,
    );
    expect(validateHotelSearch(criteria({ minPriceMinor: 10000, maxPriceMinor: 10000 }))).toEqual({});
  });

  it('keeps the minimum rating within 1-5', () => {
    expect(validateHotelSearch(criteria({ minRating: 6 })).minRating).toBeDefined();
    expect(validateHotelSearch(criteria({ minRating: 4 }))).toEqual({});
  });
});

describe('toBackendSearchQuery', () => {
  it('uses the backend key names and omits unset filters', () => {
    const query = new URLSearchParams(
      toBackendSearchQuery(criteria({ minPriceMinor: 5000, sort: 'rating', order: 'desc', page: 2 })),
    );
    expect(Object.fromEntries(query)).toEqual({
      cityId: 'cairo',
      checkIn: '2027-01-10',
      checkOut: '2027-01-13',
      guests: '2',
      rooms: '1',
      minPriceMinor: '5000',
      sort: 'rating',
      order: 'desc',
      page: '2',
    });
  });
});

describe('hotelDetailHref', () => {
  it('deep-links the stay so /hotels/[id] preloads live rooms', () => {
    expect(hotelDetailHref('h1', { checkIn: '2027-01-10', checkOut: '2027-01-13', guests: 3, rooms: 2 })).toBe(
      '/hotels/h1?checkIn=2027-01-10&checkOut=2027-01-13&guests=3&rooms=2',
    );
  });
});

describe('normalizeUploadUrl', () => {
  it('strips the backend origin from upload URLs', () => {
    expect(normalizeUploadUrl('http://localhost:3000/uploads/hotels/a.jpg')).toBe('/uploads/hotels/a.jpg');
    expect(normalizeUploadUrl('https://api.onrender.com/uploads/b.png')).toBe('/uploads/b.png');
    expect(normalizeUploadUrl('/uploads/c.jpg')).toBe('/uploads/c.jpg');
  });

  it('returns null for empty values', () => {
    expect(normalizeUploadUrl(undefined)).toBeNull();
    expect(normalizeUploadUrl('  ')).toBeNull();
  });
});

describe('nightsBetween', () => {
  it('counts nights across a month end', () => {
    expect(nightsBetween('2027-01-31', '2027-02-02')).toBe(2);
    expect(nightsBetween('2027-01-10', '2027-01-10')).toBe(0);
    expect(nightsBetween(null, '2027-01-10')).toBe(0);
  });
});

describe('earliestTodayAnywhere', () => {
  it('is the calendar date at UTC-12, so it never blocks a check-in that is still today somewhere', () => {
    expect(earliestTodayAnywhere(new Date('2027-03-10T11:59:00Z'))).toBe('2027-03-09');
    expect(earliestTodayAnywhere(new Date('2027-03-10T12:00:00Z'))).toBe('2027-03-10');
  });
});
