import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { randomBytes } from 'crypto';
import { RefundInput, RefundPort } from '../ports/refund.port';

/**
 * Local stand-in for P7's refund path. It writes the `refunds` row P7 will own
 * (data-model 16) so the 100% refund is durable and testable; the external
 * Stripe call belongs to P7 once it merges.
 */
@Injectable()
export class LocalRefundAdapter implements RefundPort {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async issue(input: RefundInput): Promise<{ id: string; stripeRefundId: string }> {
    const id = new Types.ObjectId();
    const stripeRefundId = `re_${randomBytes(12).toString('hex')}`;

    await this.connection.collection('refunds').insertOne(
      {
        _id: id,
        bookingId: input.bookingId,
        bookingType: input.bookingType,
        amountMinor: input.amountMinor,
        currency: input.currency,
        reason: input.reason,
        status: 'refunded',
        stripeRefundId,
        createdAt: new Date(),
      },
      { session: input.session },
    );

    return { id: id.toHexString(), stripeRefundId };
  }
}
