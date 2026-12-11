import { Types } from 'mongoose';
import Stripe from 'stripe';
import request from 'supertest';
import { Agent, Harness, createHarness, newAgent, registerUser } from './harness';
import { STRIPE, type StripePort } from '../../src/modules/payments/ports/stripe.port';
import { FlightBookingsService } from '../../src/modules/flights/flight-bookings.service';
import { PaymentsService } from '../../src/modules/payments/payments.service';
import { REFUND_RETRY_DELAYS_MS, RefundsService } from '../../src/modules/payments/refunds.service';

const WEBHOOK_SECRET = 'whsec_payments_e2e_only';
const PLATFORM_CURRENCY = 'USD';

// Hermetic: the local Stripe stand-in, no live key, real signature checks.
process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
delete process.env.STRIPE_SECRET_KEY;
process.env.ENABLE_PAYMENT_RECONCILE = 'false';

const stripe = new Stripe('sk_test_dummy');

interface BookingFixture {
  id: string;
  userId: string;
}

async function insertFlightBooking(
  harness: Harness,
  options: {
    userId: string;
    status?: 'pending_payment' | 'confirmed' | 'expired';
    policyAccepted?: boolean;
    holdMinutesFromNow?: number;
    totalMinor?: number;
    passengers?: { name: string; passengerType?: string }[];
  },
): Promise<BookingFixture> {
  const _id = new Types.ObjectId();
  const now = new Date();
  const holdMinutes = options.holdMinutesFromNow ?? 10;
  await harness.connection.collection('flight_bookings').insertOne({
    _id,
    userId: new Types.ObjectId(options.userId),
    type: 'one_way',
    status: options.status ?? 'pending_payment',
    held: (options.status ?? 'pending_payment') === 'pending_payment',
    totalMinor: options.totalMinor ?? 25000,
    holdExpiresAt: new Date(now.getTime() + holdMinutes * 60_000),
    ...(options.policyAccepted === false
      ? {}
      : { policyAcceptedAt: now, policySnapshot: { cancellationTiers: [] } }),
    segments: [],
    passengers: options.passengers ?? [{ name: 'E2E Passenger', passengerType: 'adult' }],
    heldSeats: [],
    changeHistory: [],
    createdAt: now,
    updatedAt: now,
  });

  return { id: String(_id), userId: options.userId };
}

function signedEvent(event: Record<string, unknown>): { payload: string; header: string } {
  const payload = JSON.stringify(event);
  return {
    payload,
    header: stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }),
  };
}

function intentEvent(
  id: string,
  intentId: string,
  type: 'payment_intent.succeeded' | 'payment_intent.payment_failed' | 'payment_intent.canceled',
  amountMinor = 25000,
): Record<string, unknown> {
  return {
    id,
    object: 'event',
    type,
    data: {
      object: {
        id: intentId,
        object: 'payment_intent',
        status: type === 'payment_intent.succeeded' ? 'succeeded' : 'requires_payment_method',
        amount: amountMinor,
        currency: PLATFORM_CURRENCY.toLowerCase(),
      },
    },
  };
}

/** The intent id the app stored, read back rather than guessed from the adapter. */
async function intentIdFor(harness: Harness, paymentId: string): Promise<string> {
  const row = await harness.connection
    .collection('payments')
    .findOne({ _id: new Types.ObjectId(paymentId) });
  return String(row?.stripePaymentIntentId);
}

async function postWebhook(
  harness: Harness,
  payload: string,
  header: string | undefined,
): Promise<request.Response> {
  const call = request(harness.server)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json');
  if (header) call.set('stripe-signature', header);
  return call.send(payload);
}

describe('PAY-01 payments (e2e)', () => {
  let harness: Harness;
  let agent: Agent;
  let userId: string;

  beforeAll(async () => {
    harness = await createHarness();
    const user = await registerUser(harness);
    agent = user.agent;
    userId = user.id;
  });

  afterAll(async () => {
    await harness.close();
  });

  async function createPayment(booking: BookingFixture) {
    const response = await agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: booking.id })
      .expect(201);
    return response.body as { paymentId: string; clientSecret: string; status: string };
  }

  it('requires a session', async () => {
    const guest = newAgent(harness);
    const booking = await insertFlightBooking(harness, { userId });
    const response = await guest
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: booking.id })
      .expect(401);
    expect(response.body.error).toBe('AUTH_REQUIRED');
  });

  it('refuses payment before policy acceptance', async () => {
    const booking = await insertFlightBooking(harness, { userId, policyAccepted: false });
    const response = await agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: booking.id })
      .expect(409);
    expect(response.body.error).toBe('POLICY_NOT_ACCEPTED');
  });

  it('refuses payment once the hold has expired', async () => {
    const booking = await insertFlightBooking(harness, { userId, holdMinutesFromNow: -1 });
    const response = await agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: booking.id })
      .expect(409);
    expect(response.body.error).toBe('HOLD_EXPIRED');
  });

  it('refuses a flight hold that has no passengers', async () => {
    const booking = await insertFlightBooking(harness, { userId, passengers: [] });
    const response = await agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: booking.id })
      .expect(400);
    expect(response.body.error).toBe('VALIDATION_FAILED');

    // The hold itself is untouched: the client can still complete the passenger form.
    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.id) });
    expect(stored?.status).toBe('pending_payment');
  });

  it('answers two concurrent payment requests with one intent', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const [first, second] = await Promise.all([
      agent.post('/api/payments').send({ bookingType: 'flight', bookingId: booking.id }),
      agent.post('/api/payments').send({ bookingType: 'flight', bookingId: booking.id }),
    ]);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.body.paymentId).toBe(second.body.paymentId);

    const rows = await harness.connection
      .collection('payments')
      .find({ bookingId: new Types.ObjectId(booking.id), purpose: 'booking' })
      .toArray();
    expect(rows).toHaveLength(1);
  });

  it('does not reveal another user’s booking', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const stranger = await registerUser(harness);
    const response = await stranger.agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: booking.id })
      .expect(404);
    expect(response.body.error).toBe('NOT_FOUND');
  });

  it('creates one PaymentIntent for the booking and reuses it', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const first = await createPayment(booking);
    expect(first).toEqual({
      paymentId: expect.any(String),
      clientSecret: expect.any(String),
      status: 'pending',
    });

    const second = await createPayment(booking);
    expect(second.paymentId).toBe(first.paymentId);
    expect(second.clientSecret).toBe(first.clientSecret);

    const rows = await harness.connection
      .collection('payments')
      .find({ bookingId: new Types.ObjectId(booking.id) })
      .toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      amountMinor: 25000,
      currency: PLATFORM_CURRENCY,
      purpose: 'booking',
      status: 'pending',
    });

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.id) });
    expect(String(stored?.paymentId)).toBe(first.paymentId);
  });

  it('reads a payment for its owner and nobody else', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const { paymentId } = await createPayment(booking);

    const own = await agent.get(`/api/payments/${paymentId}`).expect(200);
    expect(own.body).toMatchObject({ id: paymentId, bookingId: booking.id, status: 'pending' });

    const stranger = await registerUser(harness);
    const other = await stranger.agent.get(`/api/payments/${paymentId}`).expect(404);
    expect(other.body.error).toBe('NOT_FOUND');
  });

  it('retries on the same intent instead of creating a second', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const created = await createPayment(booking);

    const retried = await agent.post(`/api/payments/${created.paymentId}/retry`).expect(200);
    expect(retried.body.paymentId).toBe(created.paymentId);
    expect(retried.body.clientSecret).toBe(created.clientSecret);

    const rows = await harness.connection
      .collection('payments')
      .countDocuments({ bookingId: new Types.ObjectId(booking.id) });
    expect(rows).toBe(1);
  });

  it('rejects a webhook whose signature does not match', async () => {
    const event = intentEvent('evt_bad_sig', 'pi_whatever', 'payment_intent.succeeded');
    const response = await postWebhook(harness, JSON.stringify(event), 't=1,v1=deadbeef');
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('VALIDATION_FAILED');

    const unsigned = await postWebhook(harness, JSON.stringify(event), undefined);
    expect(unsigned.status).toBe(400);
  });

  it('confirms the booking from a signed event, and a replay changes nothing', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const created = await createPayment(booking);
    const intentId = await intentIdFor(harness, created.paymentId);

    const event = intentEvent('evt_confirm_1', intentId, 'payment_intent.succeeded');
    const { payload, header } = signedEvent(event);

    const first = await postWebhook(harness, payload, header);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ received: true });

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.id) });
    expect(stored?.status).toBe('confirmed');
    expect(stored?.reference).toMatch(/^FL-[0-9A-F]{8}$/);

    const payment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(created.paymentId) });
    expect(payment?.status).toBe('succeeded');

    const replay = await postWebhook(harness, payload, header);
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual({ received: true });

    const ledger = await harness.connection
      .collection('webhook_events')
      .find({ stripeEventId: 'evt_confirm_1' })
      .toArray();
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ type: 'payment_intent.succeeded', outcome: 'applied' });

    const notifications = await harness.connection
      .collection('notifications')
      .find({ userId: new Types.ObjectId(userId), type: 'booking_confirmed' })
      .toArray();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].payload).toMatchObject({
      bookingId: booking.id,
      bookingType: 'flight',
      status: 'confirmed',
    });
  });

  it('leaves the hold alive when a payment fails', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const created = await createPayment(booking);
    const intentId = await intentIdFor(harness, created.paymentId);

    const { payload, header } = signedEvent(
      intentEvent('evt_failed_1', intentId, 'payment_intent.payment_failed'),
    );
    const response = await postWebhook(harness, payload, header);
    expect(response.status).toBe(200);

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.id) });
    expect(stored?.status).toBe('pending_payment');

    const payment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(created.paymentId) });
    expect(payment?.status).toBe('failed');

    const ledger = await harness.connection
      .collection('webhook_events')
      .findOne({ stripeEventId: 'evt_failed_1' });
    expect(ledger?.outcome).toBe('ignored');
  });

  it('refunds a payment that lands after the hold expired, and answers 200', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const created = await createPayment(booking);
    const intentId = await intentIdFor(harness, created.paymentId);

    await harness.connection
      .collection('flight_bookings')
      .updateOne({ _id: new Types.ObjectId(booking.id) }, { $set: { status: 'expired' } });

    const { payload, header } = signedEvent(
      intentEvent('evt_late_1', intentId, 'payment_intent.succeeded'),
    );
    const response = await postWebhook(harness, payload, header);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ received: true });

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.id) });
    expect(stored?.status).toBe('expired');
    expect(stored?.reference).toBeUndefined();

    const refunds = await harness.connection
      .collection('refunds')
      .find({ paymentId: new Types.ObjectId(created.paymentId) })
      .toArray();
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({
      amountMinor: 25000,
      currency: PLATFORM_CURRENCY,
      status: 'refunded',
      reason: 'booking_expired_before_payment',
    });
    expect(refunds[0].stripeRefundId).toMatch(/^re_local_/);

    const ledger = await harness.connection
      .collection('webhook_events')
      .findOne({ stripeEventId: 'evt_late_1' });
    expect(ledger?.outcome).toBe('moved');

    const notifications = await harness.connection
      .collection('notifications')
      .find({ userId: new Types.ObjectId(userId), type: 'refund_issued' })
      .toArray();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].payload).toMatchObject({ amountMinor: 25000, status: 'refunded' });
  });

  describe('PAY-03 recovery: failed refunds are retried', () => {
    async function failedRefundFixture(overrides: Record<string, unknown> = {}) {
      const booking = await insertFlightBooking(harness, { userId });
      const created = await createPayment(booking);
      const paymentId = new Types.ObjectId(created.paymentId);
      await harness.connection.collection('payments').updateOne({ _id: paymentId }, { $set: { status: 'succeeded' } });
      await harness.connection
        .collection('flight_bookings')
        .updateOne({ _id: new Types.ObjectId(booking.id) }, { $set: { status: 'cancelled', held: false } });
      const refundId = new Types.ObjectId();
      await harness.connection.collection('refunds').insertOne({
        _id: refundId,
        paymentId,
        bookingId: new Types.ObjectId(booking.id),
        bookingType: 'flight',
        amountMinor: 10000,
        currency: PLATFORM_CURRENCY,
        stripeRefundId: `failed_${refundId.toString()}`,
        status: 'failed',
        reason: 'user_cancellation',
        createdAt: new Date(),
        retryCount: 0,
        nextRetryAt: new Date(Date.now() - 1000),
        ...overrides,
      });
      return refundId;
    }

    it('resends a refund Stripe never received, and leaves a refund Stripe declined alone', async () => {
      const retried = await failedRefundFixture();
      const declined = await failedRefundFixture({ stripeRefundId: 're_declined_by_stripe' });

      const settled = await harness.app.get(RefundsService).retryFailedRefunds();
      expect(settled).toBe(1);

      const resent = await harness.connection.collection('refunds').findOne({ _id: retried });
      expect(resent).toMatchObject({ status: 'refunded', retryCount: 1 });
      expect(resent?.stripeRefundId).toMatch(/^re_local_/);
      expect(resent?.nextRetryAt).toBeUndefined();

      const untouched = await harness.connection.collection('refunds').findOne({ _id: declined });
      expect(untouched).toMatchObject({ status: 'failed', stripeRefundId: 're_declined_by_stripe', retryCount: 0 });
    });

    it('backs off while Stripe keeps failing, and gives up after the last attempt', async () => {
      const stripePort = harness.app.get<StripePort>(STRIPE);
      const spy = jest.spyOn(stripePort, 'refund').mockRejectedValue(new Error('stripe down'));
      try {
        const first = await failedRefundFixture();
        const last = await failedRefundFixture({ retryCount: REFUND_RETRY_DELAYS_MS.length - 1 });

        const before = Date.now();
        expect(await harness.app.get(RefundsService).retryFailedRefunds()).toBe(0);

        const backedOff = await harness.connection.collection('refunds').findOne({ _id: first });
        expect(backedOff).toMatchObject({ status: 'failed', retryCount: 1 });
        expect(backedOff?.nextRetryAt.getTime()).toBeGreaterThanOrEqual(before + REFUND_RETRY_DELAYS_MS[1]);

        const exhausted = await harness.connection.collection('refunds').findOne({ _id: last });
        expect(exhausted).toMatchObject({ status: 'failed', retryCount: REFUND_RETRY_DELAYS_MS.length });
        expect(exhausted?.nextRetryAt).toBeUndefined();
      } finally {
        spy.mockRestore();
      }
    });
  });

  it('FLT-22: a hold whose intent Stripe cannot cancel waits out the grace period, then expires', async () => {
    const spy = jest
      .spyOn(harness.app.get(PaymentsService), 'cancelIntentForBooking')
      .mockRejectedValue(new Error('stripe down'));
    try {
      const recent = await insertFlightBooking(harness, { userId, holdMinutesFromNow: -1 });
      const stale = await insertFlightBooking(harness, { userId, holdMinutesFromNow: -20 });

      await harness.app.get(FlightBookingsService).expireLapsedHolds();

      const statusOf = async (id: string) =>
        (await harness.connection.collection('flight_bookings').findOne({ _id: new Types.ObjectId(id) }))
          ?.status;
      expect(await statusOf(recent.id)).toBe('pending_payment');
      expect(await statusOf(stale.id)).toBe('expired');
    } finally {
      spy.mockRestore();
    }
  });

  it('closes the reconcile route unless the flag is on', async () => {
    const booking = await insertFlightBooking(harness, { userId });
    const { paymentId } = await createPayment(booking);
    const response = await agent.post(`/api/payments/${paymentId}/reconcile`).expect(404);
    expect(response.body.error).toBe('NOT_FOUND');
  });
});
