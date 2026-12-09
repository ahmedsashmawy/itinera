import { describe, expect, it } from 'vitest';
import { itineraryMetaSchema, MAX_COUNTRIES } from '../validation';

const base = {
  title: 'Cairo and Tokyo in December',
  startDate: '2026-12-08',
  countries: ['EG'],
  visibility: 'private' as const,
};

describe('itinerary metadata validation', () => {
  it('accepts a titled trip with a real start date and one country', () => {
    expect(itineraryMetaSchema.safeParse(base).success).toBe(true);
  });

  it('rejects a blank title and a title over 100 characters', () => {
    expect(itineraryMetaSchema.safeParse({ ...base, title: '   ' }).success).toBe(false);
    expect(
      itineraryMetaSchema.safeParse({ ...base, title: 'x'.repeat(101) }).success,
    ).toBe(false);
  });

  it('rejects an impossible start date', () => {
    expect(
      itineraryMetaSchema.safeParse({ ...base, startDate: '2026-02-31' }).success,
    ).toBe(false);
  });

  it('requires at least one country and ignores empty picker rows', () => {
    expect(itineraryMetaSchema.safeParse({ ...base, countries: [''] }).success).toBe(false);
    expect(itineraryMetaSchema.safeParse({ ...base, countries: ['', 'JP'] }).success).toBe(true);
  });

  it('caps the route at the backend country limit', () => {
    const tooMany = Array.from({ length: MAX_COUNTRIES + 1 }, (_, index) => `C${index}`);
    expect(itineraryMetaSchema.safeParse({ ...base, countries: tooMany }).success).toBe(false);
  });

  it('only allows the two visibility values', () => {
    expect(
      itineraryMetaSchema.safeParse({ ...base, visibility: 'unlisted' }).success,
    ).toBe(false);
  });
});
