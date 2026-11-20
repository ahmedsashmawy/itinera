import { AppError } from '../../common/errors/app-error';

/**
 * PAY-03 arithmetic. A tier is a percentage of the booking total, and money is
 * integer minor units, so the refund is rounded once, at the end.
 */
export function refundAmountFor(totalMinor: number, refundPercent: number): number {
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) {
    throw new AppError('INTERNAL', 'A booking total must be a non-negative integer in minor units.');
  }
  if (!Number.isFinite(refundPercent) || refundPercent < 0 || refundPercent > 100) {
    throw new AppError('INTERNAL', 'A refund percentage must be between 0 and 100.');
  }
  if (refundPercent === 0) return 0;
  if (refundPercent === 100) return totalMinor;
  return Math.round((totalMinor * refundPercent) / 100);
}

/**
 * PAY-04: the platform currency is the only one a booking, a payment or a
 * refund may carry. One place decides it so a spec can assert it.
 */
export function assertPlatformCurrency(currency: string, platformCurrency: string): void {
  if (currency.toUpperCase() !== platformCurrency.toUpperCase()) {
    throw new AppError('INVALID_CURRENCY', 'Payments settle in the platform currency only.', [
      { field: 'currency', issue: `must be ${platformCurrency.toUpperCase()}` },
    ]);
  }
}
