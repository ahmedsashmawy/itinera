import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { randomBytes } from 'crypto';
import { RefundInput, RefundPort } from '../ports/refund.port';

/**
 * Fallback for a confirmed booking that has no successful payment row (the
 * fixtures P3/P4 seed). A real paid booking goes through PaymentsRefundAdapter
 * to P7's Stripe path; this one only keeps the moderator route testable.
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
      input.session ? { session: input.session } : undefined,
    );

    return { id: id.toHexString(), stripeRefundId };
  }
}
