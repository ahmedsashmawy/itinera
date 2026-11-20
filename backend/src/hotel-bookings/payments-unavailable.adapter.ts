import { Injectable } from '@nestjs/common';
import type { Types } from 'mongoose';

import { AppError } from '../common/errors/app-error';
import type { PaymentsPort } from './ports';

/**
 * TODO(P7): replace this binding of PAYMENTS_PORT with the payments module (PAY-01, PAY-03).
 *
 * Until then no refund can be recorded, so `createRefund` refuses and the cancel
 * transaction rolls back rather than claim a refund that does not exist; a
 * cancellation at a 0% tier never calls it and still works. No PaymentIntent can
 * exist before P7 either, which makes cancelling one a no-op (the port allows that).
 *
 * VERSION_CONFLICT (409) because the canonical list has no "unavailable" code and
 * this is the code the lane already uses when a reservation cannot be cancelled
 * in its current state: the booking stays Confirmed and the client may retry later.
 */
@Injectable()
export class PaymentsUnavailableAdapter implements PaymentsPort {
  async createRefund(input: { bookingId: Types.ObjectId }): Promise<{ refundId: Types.ObjectId }> {
    throw new AppError(
      'VERSION_CONFLICT',
      'Refunds are unavailable until the payments module is merged; the reservation was not cancelled.',
      [{ bookingId: String(input.bookingId), issue: 'refunds unavailable' }],
    );
  }

  /** Unreachable while `createRefund` refuses: no refund row can exist to send. */
  async issueRefund(refundId: Types.ObjectId): Promise<void> {
    throw new Error(`Refund ${refundId} cannot be sent: the payments module (P7) is not merged.`);
  }

  async cancelPaymentIntent(): Promise<void> {}
}
