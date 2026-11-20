import {
  computeRefund,
  daysBeforeDeparture,
  selectTier,
} from '../../src/modules/flights/pricing/cancellation-policy';
import type { CancellationTier } from '../../src/modules/flights/booking.types';

/**
 * `docs/plan/P4.md` 6, unit list: tier selection for cancellation. The tier is
 * the one with the largest `daysBefore` that is still at or below the days left
 * before departure; below every tier there is no refund.
 */

const TIERS: CancellationTier[] = [
  { daysBefore: 30, refundPercent: 100 },
  { daysBefore: 14, refundPercent: 75 },
  { daysBefore: 7, refundPercent: 50 },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return (error as { code?: string }).code ?? 'NO_CODE';
  }
  return 'DID_NOT_THROW';
}

function departingInDays(days: number, now = new Date('2026-11-18T12:00:00.000Z')): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

describe('selectTier', () => {
  it('picks the tier with the largest daysBefore that still applies', () => {
    expect(selectTier(TIERS, 40)).toEqual({ refundPercent: 100, daysBefore: 30 });
    expect(selectTier(TIERS, 30)).toEqual({ refundPercent: 100, daysBefore: 30 });
    expect(selectTier(TIERS, 20)).toEqual({ refundPercent: 75, daysBefore: 14 });
    expect(selectTier(TIERS, 14)).toEqual({ refundPercent: 75, daysBefore: 14 });
    expect(selectTier(TIERS, 12)).toEqual({ refundPercent: 50, daysBefore: 7 });
    expect(selectTier(TIERS, 7)).toEqual({ refundPercent: 50, daysBefore: 7 });
  });

  it('returns zero percent below every tier', () => {
    expect(selectTier(TIERS, 3)).toEqual({ refundPercent: 0, daysBefore: 3 });
    expect(selectTier([], 32)).toEqual({ refundPercent: 0, daysBefore: 32 });
  });

  it('is not confused by tiers stored in a different order', () => {
    const shuffled = [TIERS[2], TIERS[0], TIERS[1]];
    expect(selectTier(shuffled, 21).refundPercent).toBe(75);
  });
});

describe('daysBeforeDeparture', () => {
  it('floors whole days and keeps the sign', () => {
    const now = new Date('2026-11-18T12:00:00.000Z');
    expect(daysBeforeDeparture(departingInDays(3, now), now)).toBe(3);
    expect(daysBeforeDeparture(new Date(now.getTime() + 3.5 * DAY_MS), now)).toBe(3);
    expect(daysBeforeDeparture(new Date(now.getTime() - DAY_MS), now)).toBe(-1);
  });
});

describe('computeRefund', () => {
  it('splits the total into a refund and a fee that add back exactly', () => {
    const now = new Date('2026-11-18T12:00:00.000Z');
    const refund = computeRefund(24_500, TIERS, departingInDays(20, now), now);

    expect(refund).toEqual({
      daysBefore: 20,
      refundPercent: 75,
      refundMinor: 18_375,
      feeMinor: 6_125,
      totalMinor: 24_500,
    });
    expect(refund.refundMinor + refund.feeMinor).toBe(refund.totalMinor);
  });

  it('rounds to the nearest minor unit without losing or inventing one', () => {
    const now = new Date('2026-11-18T12:00:00.000Z');
    const refund = computeRefund(19_999, TIERS, departingInDays(20, now), now);

    expect(refund.refundMinor).toBe(14_999);
    expect(refund.feeMinor).toBe(5_000);
    expect(refund.refundMinor + refund.feeMinor).toBe(refund.totalMinor);
  });

  it('returns nothing below the lowest tier', () => {
    const now = new Date('2026-11-18T12:00:00.000Z');
    const refund = computeRefund(24_500, TIERS, departingInDays(2, now), now);

    expect(refund.refundPercent).toBe(0);
    expect(refund.refundMinor).toBe(0);
    expect(refund.feeMinor).toBe(24_500);
  });

  it('refuses a booking whose flight has departed', () => {
    const now = new Date('2026-11-18T12:00:00.000Z');
    expect(codeOf(() => computeRefund(24_500, TIERS, departingInDays(-1, now), now))).toBe(
      'FLIGHT_DEPARTING',
    );
  });

  it('refuses a total that is not a non-negative minor-unit integer', () => {
    const now = new Date('2026-11-18T12:00:00.000Z');
    expect(codeOf(() => computeRefund(24_500.5, TIERS, departingInDays(20, now), now))).toBe(
      'VALIDATION_FAILED',
    );
    expect(codeOf(() => computeRefund(-1, TIERS, departingInDays(20, now), now))).toBe(
      'VALIDATION_FAILED',
    );
  });
});
