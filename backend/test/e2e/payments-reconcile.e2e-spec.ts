import { Types } from 'mongoose';
import { Harness, createAdmin, createHarness, registerUser } from './harness';
import { LocalStripeAdapter } from '../../src/modules/payments/adapters/local-stripe.adapter';
import { STRIPE } from '../../src/modules/payments/ports/stripe.port';

// The reconcile path is only interesting with the flag on; the closed half is
// covered in payments.e2e-spec.ts.
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_payments_reconcile_e2e';
delete process.env.STRIPE_SECRET_KEY;
process.env.ENABLE_PAYMENT_RECONCILE = 'true';

describe('PAY-01 reconcile (e2e)', () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it('applies Stripe’s answer to the booking, once, for the owner', async () => {
    const user = await registerUser(harness);
    const bookingId = new Types.ObjectId();
    const now = new Date();
    await harness.connection.collection('flight_bookings').insertOne({
      _id: bookingId,
      userId: new Types.ObjectId(user.id),
      status: 'pending_payment',
      held: true,
      totalMinor: 15000,
      holdExpiresAt: new Date(now.getTime() + 10 * 60_000),
      policyAcceptedAt: now,
      segments: [],
      passengers: [{ name: 'Reconcile Passenger', passengerType: 'adult' }],
      heldSeats: [],
      changeHistory: [],
      createdAt: now,
      updatedAt: now,
    });

    const created = await user.agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: String(bookingId) })
      .expect(201);

    const stripe = harness.app.get<LocalStripeAdapter>(STRIPE);
    const payment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(created.body.paymentId) });
    stripe.markSucceeded(String(payment?.stripePaymentIntentId));

    const reconciled = await user.agent
      .post(`/api/payments/${created.body.paymentId}/reconcile`)
      .expect(200);
    expect(reconciled.body).toMatchObject({ id: created.body.paymentId, status: 'succeeded' });

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: bookingId });
    expect(stored?.status).toBe('confirmed');
    expect(stored?.reference).toMatch(/^FL-[0-9A-F]{8}$/);

    const ledger = await harness.connection
      .collection('webhook_events')
      .find({ stripeEventId: { $regex: '^reconcile:' } })
      .toArray();
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ outcome: 'applied' });

    // A second reconcile is a replay: same answer, nothing re-applied.
    const again = await user.agent
      .post(`/api/payments/${created.body.paymentId}/reconcile`)
      .expect(200);
    expect(again.body.status).toBe('succeeded');
    expect(
      await harness.connection.collection('webhook_events').countDocuments({
        stripeEventId: { $regex: '^reconcile:' },
      }),
    ).toBe(1);
  });

  it('answers a stranger with NOT_FOUND and lets an admin through', async () => {
    const owner = await registerUser(harness);
    const stranger = await registerUser(harness);
    const admin = await createAdmin(harness);

    const bookingId = new Types.ObjectId();
    const now = new Date();
    await harness.connection.collection('flight_bookings').insertOne({
      _id: bookingId,
      userId: new Types.ObjectId(owner.id),
      status: 'pending_payment',
      held: true,
      totalMinor: 9000,
      holdExpiresAt: new Date(now.getTime() + 10 * 60_000),
      policyAcceptedAt: now,
      segments: [],
      passengers: [{ name: 'Reconcile Passenger', passengerType: 'adult' }],
      heldSeats: [],
      changeHistory: [],
      createdAt: now,
      updatedAt: now,
    });

    const created = await owner.agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: String(bookingId) })
      .expect(201);

    const denied = await stranger.agent
      .post(`/api/payments/${created.body.paymentId}/reconcile`)
      .expect(404);
    expect(denied.body.error).toBe('NOT_FOUND');

    const allowed = await admin
      .post(`/api/payments/${created.body.paymentId}/reconcile`)
      .expect(200);
    expect(allowed.body.id).toBe(created.body.paymentId);
  });
});
