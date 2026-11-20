import { Types } from 'mongoose';

import { AppError } from '../../../src/common/errors/app-error';
import { PaymentsUnavailableAdapter } from '../../../src/hotel-bookings/payments-unavailable.adapter';

describe('PaymentsUnavailableAdapter (TODO(P7) stand-in)', () => {
  const payments = new PaymentsUnavailableAdapter();

  it('refuses a refund with a typed 409, never a plain Error that would become 500', async () => {
    const bookingId = new Types.ObjectId();
    const refusal = payments.createRefund({ bookingId });
    await expect(refusal).rejects.toBeInstanceOf(AppError);
    await expect(refusal).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
      statusCode: 409,
      details: [{ bookingId: String(bookingId), issue: 'refunds unavailable' }],
    });
  });

  it('treats cancelling a PaymentIntent as a no-op: none can exist before P7', async () => {
    await expect(payments.cancelPaymentIntent()).resolves.toBeUndefined();
  });
});
