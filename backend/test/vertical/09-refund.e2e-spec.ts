import { Types } from 'mongoose';

import { Harness, createHarness, registerUser, RegisteredUser } from '../e2e/harness';
import { createModerator } from '../e2e/flight-fixtures';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';
import {
  CompletedBooking,
  P7_WEBHOOK_SECRET,
  holdAndComplete,
  payAndConfirm,
} from './payment-fixtures';

// Hermetic: the local Stripe stand-in, but real signature verification.
process.env.STRIPE_WEBHOOK_SECRET = P7_WEBHOOK_SECRET;
delete process.env.STRIPE_SECRET_KEY;

/**
 * Gate B spec 9 (`PLAN.md` 4.1, PAY-03): a real paid booking cancels through
 * P4's route, which computes the airline tier and hands the amount to P7's
 * refund service. 100% and partial issue through the Stripe port and are
 * recorded; 0% makes no Stripe call and writes no row.
 */
describe('Vertical spec 9 - cancel refunds per tier', () => {
  let harness: Harness;
  let seeds: FlightSeeds;
  let user: RegisteredUser;
  let policyVersion = 10;

  beforeAll(async () => {
    harness = await createHarness();
    seeds = await seedFlightWorld(harness.connection);
    user = await registerUser(harness);
  });

  afterAll(async () => {
    await harness?.close();
  });

  /** The booking snapshots the airline's tiers at acceptance, so each case sets its own. */
  async function paidBooking(refundPercent: number, name: string): Promise<CompletedBooking> {
    policyVersion += 1;
    await harness.connection.collection('airlines').updateOne(
      { _id: seeds.airlineId },
      {
        $set: {
          cancellationTiers: [{ daysBefore: 0, refundPercent }],
          policyVersion,
        },
      },
    );

    const booking = await holdAndComplete(user, seeds, name);
    await payAndConfirm(harness, user, booking);
    return booking;
  }

  it('previews a partial tier without changing anything, then refunds half through Stripe', async () => {
    const booking = await paidBooking(50, 'Half Refund');
    const expectedRefund = Math.round((booking.totalMinor * 50) / 100);

    const preview = await user.agent
      .post(`/api/flight-bookings/${booking.bookingId}/cancel`)
      .send({ confirm: false })
      .expect(200);
    expect(preview.body).toMatchObject({
      bookingId: booking.bookingId,
      status: 'confirmed',
      preview: true,
      refundPercent: 50,
      refundMinor: expectedRefund,
      feeMinor: booking.totalMinor - expectedRefund,
      totalMinor: booking.totalMinor,
    });
    expect(
      await harness.connection
        .collection('refunds')
        .countDocuments({ bookingId: new Types.ObjectId(booking.bookingId) }),
    ).toBe(0);

    const cancelled = await user.agent
      .post(`/api/flight-bookings/${booking.bookingId}/cancel`)
      .send({ confirm: true })
      .expect(200);
    expect(cancelled.body).toMatchObject({
      status: 'cancelled',
      preview: false,
      refundPercent: 50,
      refundMinor: expectedRefund,
      refundStatus: 'refunded',
    });
    expect(cancelled.body.refundId).toEqual(expect.any(String));

    const refund = await harness.connection
      .collection('refunds')
      .findOne({ _id: new Types.ObjectId(String(cancelled.body.refundId)) });
    expect(refund).toMatchObject({
      bookingType: 'flight',
      bookingId: new Types.ObjectId(booking.bookingId),
      amountMinor: expectedRefund,
      currency: 'USD',
      status: 'refunded',
      reason: 'user_cancelled',
    });
    expect(String(refund?.paymentId)).toEqual(expect.any(String));
    expect(refund?.stripeRefundId).toMatch(/^re_local_/);

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.bookingId) });
    expect(String(stored?.cancellation?.refundId)).toBe(String(cancelled.body.refundId));

    const detail = await user.agent
      .get(`/api/flight-bookings/${booking.bookingId}`)
      .expect(200);
    expect(detail.body).toMatchObject({
      status: 'cancelled',
      cancellation: {
        refundPercent: 50,
        feeMinor: booking.totalMinor - expectedRefund,
        refundStatus: 'refunded',
      },
    });

    const visible = await user.agent
      .get(`/api/refunds/${cancelled.body.refundId}`)
      .expect(200);
    expect(visible.body).toMatchObject({
      id: cancelled.body.refundId,
      bookingId: booking.bookingId,
      amountMinor: expectedRefund,
      currency: 'USD',
      status: 'refunded',
    });

    const stranger = await registerUser(harness);
    const hidden = await stranger.agent
      .get(`/api/refunds/${cancelled.body.refundId}`)
      .expect(404);
    expect(hidden.body.error).toBe('NOT_FOUND');

    const notification = await harness.connection.collection('notifications').findOne({
      userId: new Types.ObjectId(user.id),
      type: 'refund_issued',
      'payload.bookingId': booking.bookingId,
    });
    expect(notification?.payload).toMatchObject({
      amountMinor: expectedRefund,
      status: 'refunded',
      bookingType: 'flight',
    });
  });

  it('writes no refund at a 0% tier', async () => {
    const booking = await paidBooking(0, 'No Refund');

    const cancelled = await user.agent
      .post(`/api/flight-bookings/${booking.bookingId}/cancel`)
      .send({ confirm: true })
      .expect(200);
    expect(cancelled.body).toMatchObject({
      status: 'cancelled',
      refundPercent: 0,
      refundMinor: 0,
      feeMinor: booking.totalMinor,
    });
    expect(cancelled.body.refundId).toBeUndefined();
    expect(cancelled.body.refundStatus).toBeUndefined();

    expect(
      await harness.connection
        .collection('refunds')
        .countDocuments({ bookingId: new Types.ObjectId(booking.bookingId) }),
    ).toBe(0);

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.bookingId) });
    expect(stored?.cancellation?.refundId).toBeUndefined();

    const detail = await user.agent
      .get(`/api/flight-bookings/${booking.bookingId}`)
      .expect(200);
    expect(detail.body.cancellation).not.toHaveProperty('refundStatus');

    const notification = await harness.connection.collection('notifications').findOne({
      userId: new Types.ObjectId(user.id),
      type: 'refund_issued',
      'payload.bookingId': booking.bookingId,
    });
    expect(notification).toBeNull();
  });

  it('refunds the full total at a 100% tier', async () => {
    const booking = await paidBooking(100, 'Full Refund');

    const cancelled = await user.agent
      .post(`/api/flight-bookings/${booking.bookingId}/cancel`)
      .send({ confirm: true })
      .expect(200);
    expect(cancelled.body).toMatchObject({
      status: 'cancelled',
      refundPercent: 100,
      refundMinor: booking.totalMinor,
      feeMinor: 0,
      refundStatus: 'refunded',
    });

    const refund = await harness.connection
      .collection('refunds')
      .findOne({ _id: new Types.ObjectId(String(cancelled.body.refundId)) });
    expect(refund).toMatchObject({
      amountMinor: booking.totalMinor,
      currency: 'USD',
      status: 'refunded',
    });
  });

  it('refunds 100% when a moderator cancels the flight itself', async () => {
    const booking = await holdAndComplete(user, seeds, 'Provider Cancel', {
      flightId: String(seeds.returnFlightId),
      cabinId: String(seeds.returnCabinId),
    });
    const paid = await payAndConfirm(harness, user, booking);

    const moderator = await createModerator(harness, String(seeds.airlineId));
    const cancelled = await moderator
      .post(`/api/flights/${seeds.returnFlightId}/cancel`)
      .send({ confirm: true })
      .expect(200);

    expect(cancelled.body.refunds).toEqual([
      expect.objectContaining({
        bookingId: booking.bookingId,
        id: expect.any(String),
        stripeRefundId: expect.any(String),
      }),
    ]);

    const refund = await harness.connection
      .collection('refunds')
      .findOne({ _id: new Types.ObjectId(String(cancelled.body.refunds[0].id)) });
    expect(refund).toMatchObject({
      paymentId: new Types.ObjectId(paid.paymentId),
      bookingId: new Types.ObjectId(booking.bookingId),
      bookingType: 'flight',
      amountMinor: booking.totalMinor,
      currency: 'USD',
      status: 'refunded',
      reason: 'flight_cancelled',
    });

    const detail = await user.agent
      .get(`/api/flight-bookings/${booking.bookingId}`)
      .expect(200);
    expect(detail.body).toMatchObject({
      status: 'cancelled',
      cancellation: {
        refundPercent: 100,
        feeMinor: 0,
        refundStatus: 'refunded',
      },
    });

    const notifications = await harness.connection
      .collection('notifications')
      .find({
        userId: new Types.ObjectId(user.id),
        type: 'refund_issued',
        'payload.bookingId': booking.bookingId,
      })
      .toArray();
    expect(notifications).toHaveLength(1);
  });
});
