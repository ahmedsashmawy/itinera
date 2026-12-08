import { describe, expect, it } from 'vitest';
import {
  countryName,
  describeCancellationTiers,
  humanizeCityId,
  normalizeMediaUrl,
  parseStaySearchParams,
  toGalleryImages,
} from '../hotel-format';

describe('normalizeMediaUrl', () => {
  it('rewrites backend upload origins to the same-origin /uploads path', () => {
    expect(normalizeMediaUrl('http://localhost:3000/uploads/hotels/a.jpg')).toBe('/uploads/hotels/a.jpg');
    expect(normalizeMediaUrl('https://api.onrender.com/uploads/b.png')).toBe('/uploads/b.png');
    expect(normalizeMediaUrl('/uploads/c.jpg')).toBe('/uploads/c.jpg');
  });

  it('keeps other absolute URLs and drops empty or unusable values', () => {
    expect(normalizeMediaUrl('https://cdn.example.com/x.jpg')).toBe('https://cdn.example.com/x.jpg');
    expect(normalizeMediaUrl('  ')).toBeNull();
    expect(normalizeMediaUrl(undefined)).toBeNull();
    expect(normalizeMediaUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('toGalleryImages', () => {
  it('numbers alt text across the gallery', () => {
    const images = toGalleryImages({
      name: 'Nile View',
      photos: ['http://localhost:3000/uploads/1.jpg', '', '/uploads/2.jpg'],
    });
    expect(images).toEqual([
      { src: '/uploads/1.jpg', alt: 'Nile View, photo 1 of 2' },
      { src: '/uploads/2.jpg', alt: 'Nile View, photo 2 of 2' },
    ]);
  });
});

describe('parseStaySearchParams', () => {
  it('keeps both dates with guests and rooms', () => {
    expect(
      parseStaySearchParams({ checkIn: '2030-01-10', checkOut: '2030-01-13', guests: '3', rooms: '2' }),
    ).toEqual({ checkIn: '2030-01-10', checkOut: '2030-01-13', guests: 3, rooms: 2 });
  });

  it('never keeps a single date (the backend would answer 400)', () => {
    const parsed = parseStaySearchParams({ checkIn: '2030-01-10' });
    expect(parsed.checkIn).toBeUndefined();
    expect(parsed.checkOut).toBeUndefined();
    expect(parsed.issue).toMatch(/both/i);
  });

  it('rejects impossible dates, reversed ranges and stays over 92 nights', () => {
    expect(parseStaySearchParams({ checkIn: '2030-02-30', checkOut: '2030-03-02' }).issue).toBeDefined();
    expect(parseStaySearchParams({ checkIn: '2030-01-10', checkOut: '2030-01-10' }).issue).toMatch(/after/);
    expect(parseStaySearchParams({ checkIn: '2030-01-01', checkOut: '2030-04-04' }).issue).toMatch(/92/);
    expect(parseStaySearchParams({ checkIn: '2030-01-01', checkOut: '2030-04-03' }).checkOut).toBe('2030-04-03');
  });

  it('ignores invalid guest and room counts', () => {
    expect(parseStaySearchParams({ guests: '0', rooms: 'two' })).toEqual({});
  });
});

describe('describeCancellationTiers', () => {
  it('turns tiers into non-overlapping windows, longest notice first', () => {
    const { rows, noRefundWindow } = describeCancellationTiers([
      { daysBefore: 1, refundPercent: 0 },
      { daysBefore: 14, refundPercent: 100 },
      { daysBefore: 7, refundPercent: 50 },
    ]);
    expect(rows.map((row) => [row.window, row.refundPercent])).toEqual([
      ['14 days or more before check-in', 100],
      ['7 to 13 days before check-in', 50],
      ['1 to 6 days before check-in', 0],
    ]);
    expect(noRefundWindow).toBeUndefined();
  });

  it('reports the no-refund window below the smallest threshold', () => {
    const { rows, noRefundWindow } = describeCancellationTiers([{ daysBefore: 3, refundPercent: 80 }]);
    expect(rows[0].window).toBe('3 days or more before check-in');
    expect(noRefundWindow).toBe('1 to 2 days before check-in');
    expect(describeCancellationTiers([{ daysBefore: 2, refundPercent: 50 }]).noRefundWindow).toBe(
      '1 day before check-in',
    );
  });

  it('handles an empty policy', () => {
    expect(describeCancellationTiers([])).toEqual({ rows: [] });
  });
});

describe('location labels', () => {
  it('humanizes city keys and names countries', () => {
    expect(humanizeCityId('new_york')).toBe('New York');
    expect(countryName('EG')).toBe('Egypt');
  });
});
