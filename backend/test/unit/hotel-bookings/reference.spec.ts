import { generateHotelReference, HOTEL_REFERENCE_PATTERN } from '../../../src/hotel-bookings/reference';

describe('generateHotelReference', () => {
  it('is HB- followed by 8 uppercase Crockford base32 characters', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateHotelReference()).toMatch(HOTEL_REFERENCE_PATTERN);
    }
  });

  it('never uses the ambiguous letters I, L, O or U', () => {
    const all = Array.from({ length: 500 }, () => generateHotelReference().slice(3)).join('');
    expect(all).not.toMatch(/[ILOU]/);
  });

  it('maps the random source onto the alphabet', () => {
    expect(generateHotelReference(() => 0)).toBe('HB-00000000');
    expect(generateHotelReference((max) => max - 1)).toBe('HB-ZZZZZZZZ');
  });

  it('does not repeat across many draws', () => {
    const refs = new Set(Array.from({ length: 10_000 }, () => generateHotelReference()));
    expect(refs.size).toBe(10_000);
  });
});
