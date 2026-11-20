import { Injectable } from '@nestjs/common';
import type { Types } from 'mongoose';

import type { PaymentsPort } from './ports';

/**
 * TODO(P7): replace this binding of PAYMENTS_PORT with the payments module (PAY-01, PAY-03).
 *
 * Until then no refund can be recorded, so `createRefund` refuses and the cancel
 * transaction rolls back rather than claim a refund that does not exist; a
 * cancellation at a 0% tier never calls it and still works. No PaymentIntent can
 * exist before P7 either, which makes cancelling one a no-op (the port allows that).
 */
@Injectable()
export class PaymentsUnavailableAdapter implements PaymentsPort {
  async createRefund(): Promise<{ refundId: Types.ObjectId }> {
    throw new Error('Refunds are unavailable until the payments module (P7) is merged.');
  }

  async cancelPaymentIntent(): Promise<void> {}
}
