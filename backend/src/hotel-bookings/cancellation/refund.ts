import type { BookingStatus } from '../../common/enums/booking-status';
import { daysBetween } from '../inventory/nights';

export interface CancellationTier {
  daysBefore: number;
  refundPercent: number;
}

/**
 * GLOSSARY "Cancellation tier" (FLT-09, HTL-10): the tier with the highest
 * daysBefore that does not exceed the days remaining; no such tier means 0%.
 */
export function selectRefundPercent(tiers: readonly CancellationTier[], daysRemaining: number): number {
  let best: CancellationTier | undefined;
  for (const tier of tiers) {
    if (tier.daysBefore <= daysRemaining && (!best || tier.daysBefore > best.daysBefore)) best = tier;
  }
  return best?.refundPercent ?? 0;
}

export interface CancellationQuote {
  allowed: boolean;
  /** Calendar days from today (hotel zone) to check-in. */
  daysRemaining: number;
  refundPercent: number;
  refundMinor: number;
  /** The part of the total kept; stored as `cancellation.feeMinor` (data-model 13). */
  feeMinor: number;
}

/**
 * HTL-21: whole reservation only, Confirmed only, before the check-in date in
 * the hotel's zone, refund computed on the full total. The same quote answers
 * `{confirm:false}` and is what `{confirm:true}` performs (`PLAN.md` 7).
 *
 * The refund rounds down to a whole minor unit, so it never exceeds the tier's percentage.
 */
export function quoteCancellation(
  booking: { status: BookingStatus; checkIn: string; totalMinor: number },
  tiers: readonly CancellationTier[],
  today: string,
): CancellationQuote {
  const daysRemaining = daysBetween(today, booking.checkIn);
  const allowed = booking.status === 'confirmed' && daysRemaining > 0;
  const refundPercent = allowed ? selectRefundPercent(tiers, daysRemaining) : 0;
  const refundMinor = allowed ? Math.floor((booking.totalMinor * refundPercent) / 100) : 0;
  return {
    allowed,
    daysRemaining,
    refundPercent,
    refundMinor,
    feeMinor: allowed ? booking.totalMinor - refundMinor : 0,
  };
}
