import type { ClientSession, Types } from 'mongoose';

/**
 * What the hotel booking lane needs from other lanes, as interfaces only.
 * The real implementations are bound to these tokens when the module is
 * registered; tests bind fakes.
 */

/** TODO(P7): bind to the payments module (PAY-01, PAY-03). */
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

/** TODO(P1): bind to NotificationWriter (`PLAN.md` 2.1 names P1 as its owner). */
export const NOTIFICATIONS_PORT = Symbol('HotelNotificationsPort');

/** `modules.md` 8: the notification types are a closed set; these are the two this lane sends. */
export type HotelNotificationType = 'booking_confirmed' | 'booking_cancelled';

/** `modules.md` 8: exactly these keys, no others. */
export interface NotificationPayload {
  reference?: string;
  bookingType?: 'hotel';
  bookingId?: string;
  status?: string;
  amountMinor?: number;
  effectiveDate?: string;
}

export interface NotificationsPort {
  notify(userId: Types.ObjectId, type: HotelNotificationType, payload: NotificationPayload): Promise<void>;
}
