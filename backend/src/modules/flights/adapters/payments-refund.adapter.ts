import { Injectable } from '@nestjs/common';

import { RefundsService } from '../../payments/refunds.service';
import type { RefundInput, RefundPort } from '../ports/refund.port';
import { LocalRefundAdapter } from './local-refund.adapter';

/**
 * P7's binding for P4's provider-cancellation path (FLT-06): a booking with a
 * successful payment refunds through Stripe and records its `paymentId`. A row
 * seeded for P3/P4 without a payment keeps the local row so the moderator route
 * stays testable. P4's `FlightsService` already writes the `refund_issued`
 * notification on this path, so the service is asked not to duplicate it.
 */
@Injectable()
export class PaymentsRefundAdapter implements RefundPort {
  constructor(
    private readonly refunds: RefundsService,
    private readonly local: LocalRefundAdapter,
  ) {}

  async issue(input: RefundInput): Promise<{ id: string; stripeRefundId: string }> {
    const issued = await this.refunds.issueForBookingCancellation(
      {
        bookingType: input.bookingType,
        bookingId: String(input.bookingId),
        amountMinor: input.amountMinor,
        reason: input.reason,
      },
      { notify: false },
    );
    if (issued) {
      return { id: issued.refundId, stripeRefundId: issued.stripeRefundId };
    }
    return this.local.issue(input);
  }
}
