import { refundPercentFor } from '../../src/modules/airlines/airlines.service';

/** FLT-09: highest threshold that still fits wins; nothing fitting is 0%. */
describe('Cancellation tier lookup (FLT-09)', () => {
  const tiers = [
    { daysBefore: 14, refundPercent: 100 },
    { daysBefore: 7, refundPercent: 75 },
    { daysBefore: 2, refundPercent: 25 },
  ];

  it('picks the highest threshold not exceeding the days remaining', () => {
    expect(refundPercentFor(tiers, 45)).toBe(100);
    expect(refundPercentFor(tiers, 14)).toBe(100);
    expect(refundPercentFor(tiers, 13)).toBe(75);
    expect(refundPercentFor(tiers, 7)).toBe(75);
    expect(refundPercentFor(tiers, 2)).toBe(25);
  });

  it('returns 0% below the lowest threshold and when there are no tiers', () => {
    expect(refundPercentFor(tiers, 1)).toBe(0);
    expect(refundPercentFor(tiers, 0)).toBe(0);
    expect(refundPercentFor([], 90)).toBe(0);
  });

  it('is independent of the order the tiers were stored in', () => {
    const shuffled = [tiers[2], tiers[0], tiers[1]];
    expect(refundPercentFor(shuffled, 10)).toBe(75);
  });
});
