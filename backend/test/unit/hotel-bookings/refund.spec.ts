import { quoteCancellation, selectRefundPercent } from '../../../src/hotel-bookings/cancellation/refund';

const tiers = [
  { daysBefore: 0, refundPercent: 0 },
  { daysBefore: 7, refundPercent: 50 },
  { daysBefore: 14, refundPercent: 100 },
];

describe('selectRefundPercent', () => {
  it.each([
    [30, 100],
    [14, 100],
    [13, 50],
    [7, 50],
    [6, 0],
    [1, 0],
  ])('%i days remaining -> %i%%', (days, percent) => {
    expect(selectRefundPercent(tiers, days)).toBe(percent);
  });

  it('no tier at or below the days remaining means 0%', () => {
    expect(selectRefundPercent([{ daysBefore: 10, refundPercent: 80 }], 3)).toBe(0);
  });

  it('no tiers at all means 0%', () => {
    expect(selectRefundPercent([], 100)).toBe(0);
  });

  it('does not depend on the order tiers are stored in', () => {
    expect(selectRefundPercent([...tiers].reverse(), 10)).toBe(50);
  });
});

describe('quoteCancellation', () => {
  const confirmed = { status: 'confirmed' as const, checkIn: '2026-12-01', totalMinor: 30_000 };

  it('refunds the tier percentage of the full total (100%)', () => {
    expect(quoteCancellation(confirmed, tiers, '2026-11-10')).toEqual({
      allowed: true,
      daysRemaining: 21,
      refundPercent: 100,
      refundMinor: 30_000,
      feeMinor: 0,
    });
  });

  it('partial tier', () => {
    const quote = quoteCancellation(confirmed, tiers, '2026-11-22');
    expect(quote).toMatchObject({ refundPercent: 50, refundMinor: 15_000, feeMinor: 15_000 });
  });

  it('0% tier is still allowed before check-in', () => {
    const quote = quoteCancellation(confirmed, tiers, '2026-11-30');
    expect(quote).toMatchObject({ allowed: true, refundPercent: 0, refundMinor: 0, feeMinor: 30_000 });
  });

  it('rounds the refund down to a whole minor unit', () => {
    const quote = quoteCancellation({ ...confirmed, totalMinor: 999 }, [{ daysBefore: 0, refundPercent: 33 }], '2026-11-20');
    expect(quote.refundMinor).toBe(329);
    expect(quote.refundMinor + quote.feeMinor).toBe(999);
  });

  it('is not allowed on or after the check-in date', () => {
    expect(quoteCancellation(confirmed, tiers, '2026-12-01').allowed).toBe(false);
    expect(quoteCancellation(confirmed, tiers, '2026-12-02').allowed).toBe(false);
  });

  it.each(['pending_payment', 'expired', 'cancelled', 'completed'] as const)('is not allowed for a %s booking', (status) => {
    expect(quoteCancellation({ ...confirmed, status }, tiers, '2026-11-10')).toMatchObject({
      allowed: false,
      refundMinor: 0,
    });
  });
});
