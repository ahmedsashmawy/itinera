import type { ClientSession, Types } from 'mongoose';

/**
 * What the hotel booking lane needs from P7's payments module, as an interface
 * only. TODO(P7): bind PAYMENTS_PORT to the payments module (PAY-01, PAY-03)
 * when it lands; tests bind a fake.
 */
export const PAYMENTS_PORT = Symbol('HotelPaymentsPort');

export interface PaymentsPort {
  /**
   * PAY-03: records the refund for a cancelled hotel booking inside the
   * cancel transaction and returns its id. It must only write in `session`:
   * the Stripe refund is issued after commit (`modules.md` 2), so a rolled-back
   * cancellation leaves no refund behind.
   */
  createRefund(
    input: { bookingId: Types.ObjectId; paymentId?: Types.ObjectId; amountMinor: number; reason: string },
    session: ClientSession,
  ): Promise<{ refundId: Types.ObjectId }>;

  /**
   * PAY-01: cancels the booking's PaymentIntent before the sweep releases the
   * hold (`PLAN.md` 8.4). An external call, never inside a transaction; a
   * booking with no intent yet is a no-op.
   */
  cancelPaymentIntent(bookingId: Types.ObjectId): Promise<void>;
}
