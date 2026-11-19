import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaymentDocument, Refund, RefundDocument, RefundStatus } from '../../database/schemas/payment.schema';
import { NotificationWriter } from '../notifications/notification-writer.service';
import { STRIPE } from './ports/stripe.port';
import type { StripePort, StripeRefundView } from './ports/stripe.port';

/** The reason string a late payment carries into `refunds.reason` and Stripe metadata. */
export const BOOKING_EXPIRED_REASON = 'booking_expired_before_payment';

/**
 * PAY-03's refund path, reached from PAY-01 first: a payment that lands after
 * its hold expired is refunded in full, recorded and notified, and Stripe still
 * gets a 200 (P7.md 7). Tiered user cancellations call the same settlement once
 * PAY-03 lands; the Stripe call cannot sit inside a Mongo transaction, so every
 * caller runs this after its transaction commits.
 */
@Injectable()
export class RefundsService {
  constructor(
    @InjectModel(Refund.name) private readonly refunds: Model<RefundDocument>,
    @Inject(STRIPE) private readonly stripe: StripePort,
    private readonly notifications: NotificationWriter,
  ) {}

  async refundLatePayment(payment: PaymentDocument): Promise<void> {
    if (payment.status !== 'succeeded') return;

    const existing = await this.refunds.findOne({
      paymentId: payment._id,
      reason: BOOKING_EXPIRED_REASON,
    });
    if (existing) return;

    const refund = await this.stripe.refund({
      paymentIntentId: payment.stripePaymentIntentId,
      amountMinor: payment.amountMinor,
      reason: BOOKING_EXPIRED_REASON,
    });

    await this.refunds.create({
      paymentId: payment._id,
      bookingId: payment.bookingId,
      bookingType: payment.bookingType,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      stripeRefundId: refund.id,
      status: refundStatus(refund),
      reason: BOOKING_EXPIRED_REASON,
      createdAt: new Date(),
    });

    await this.notifications.notify(payment.userId, 'refund_issued', {
      bookingType: payment.bookingType,
      bookingId: String(payment.bookingId),
      amountMinor: payment.amountMinor,
      status: refundStatus(refund),
    });
  }
}

function refundStatus(refund: StripeRefundView): RefundStatus {
  if (refund.status === 'succeeded') return 'refunded';
  if (refund.status === 'failed') return 'failed';
  return 'pending';
}
