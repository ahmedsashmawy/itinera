import { Types } from 'mongoose';
import request from 'supertest';
import { RefundsService } from '../../src/modules/payments/refunds.service';
import { Agent, Harness, createAdmin, createHarness, registerUser } from './harness';

// Hermetic: no live Stripe key, so the module binds the local stand-in.
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_policies_e2e_only';
delete process.env.STRIPE_SECRET_KEY;

const PLATFORM_CURRENCY = 'USD';

interface Fixture {
  bookingId: string;
  paymentId: string;
}

/**
 * One harness for the whole file: `createHarness` imports AppModule after it
 * fixes MONGODB_URI, and a second import would reuse the first connection.
 */
let harness: Harness;
let refunds: RefundsService;
let agent: Agent;
let userId: string;

beforeAll(async () => {
  harness = await createHarness();
  refunds = harness.app.get(RefundsService);
  const user = await registerUser(harness);
  agent = user.agent;
  userId = user.id;
});

afterAll(async () => {
  await harness.close();
});

async function insertFlightPolicies(
  options: { policyVersion?: number; tiers?: { daysBefore: number; refundPercent: number }[] } = {},
): Promise<{ airlineId: Types.ObjectId; flightId: Types.ObjectId }> {
  const airlineId = new Types.ObjectId();
  const flightId = new Types.ObjectId();

  await harness.connection.collection('airlines').insertOne({
    _id: airlineId,
    name: 'Nile Air',
    code: `NA${new Types.ObjectId().toHexString().slice(-4).toUpperCase()}`,
    isActive: true,
    policyVersion: options.policyVersion ?? 1,
    cancellationTiers: options.tiers ?? [
      { daysBefore: 14, refundPercent: 100 },
      { daysBefore: 7, refundPercent: 50 },
      { daysBefore: 0, refundPercent: 0 },
    ],
    baggagePolicy: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 },
  });

  await harness.connection.collection('flights').insertOne({
    _id: flightId,
    airlineId,
    flightNumber: 'NA100',
    departureAirportId: 'CAI',
    arrivalAirportId: 'DXB',
  });

  return { airlineId, flightId };
}

async function insertFlightBooking(options: {
  userId: string;
  flightId: Types.ObjectId;
  status?: 'pending_payment' | 'confirmed' | 'expired';
  policyAcceptedAt?: Date | null;
  holdMinutesFromNow?: number;
  totalMinor?: number;
}): Promise<string> {
  const _id = new Types.ObjectId();
  const now = new Date();
  await harness.connection.collection('flight_bookings').insertOne({
    _id,
    userId: new Types.ObjectId(options.userId),
    type: 'one_way',
    status: options.status ?? 'pending_payment',
    held: (options.status ?? 'pending_payment') === 'pending_payment',
    totalMinor: options.totalMinor ?? 25000,
    holdExpiresAt: new Date(now.getTime() + (options.holdMinutesFromNow ?? 10) * 60_000),
    ...(options.policyAcceptedAt ? { policyAcceptedAt: options.policyAcceptedAt } : {}),
    segments: [{ flightId: options.flightId }],
    passengers: [{ name: 'Policy Passenger', passengerType: 'adult' }],
    heldSeats: [],
    changeHistory: [],
    createdAt: now,
    updatedAt: now,
  });
  return String(_id);
}

async function insertPayment(options: {
  userId: string;
  bookingId: string;
  amountMinor: number;
  status?: 'pending' | 'succeeded' | 'failed';
}): Promise<string> {
  const _id = new Types.ObjectId();
  await harness.connection.collection('payments').insertOne({
    _id,
    bookingType: 'flight',
    bookingId: new Types.ObjectId(options.bookingId),
    userId: new Types.ObjectId(options.userId),
    amountMinor: options.amountMinor,
    currency: PLATFORM_CURRENCY,
    stripePaymentIntentId: `pi_local_${new Types.ObjectId().toHexString()}`,
    status: options.status ?? 'succeeded',
    purpose: 'booking',
    createdAt: new Date(),
  });
  return String(_id);
}

describe('PAY-02 booking policies (e2e)', () => {
  it('shows the airline policies and the version to send back', async () => {
    const { flightId } = await insertFlightPolicies();
    const bookingId = await insertFlightBooking({ userId, flightId });

    const response = await agent.get(`/api/bookings/flight/${bookingId}/policies`).expect(200);
    expect(response.body).toMatchObject({
      bookingType: 'flight',
      bookingId,
      policyVersion: 1,
      policyAccepted: false,
      cancellationTiers: expect.arrayContaining([{ daysBefore: 14, refundPercent: 100 }]),
      baggagePolicy: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 },
    });
    expect(response.body).not.toHaveProperty('policyAcceptedAt');
  });

  it('does not reveal another user’s booking', async () => {
    const { flightId } = await insertFlightPolicies();
    const bookingId = await insertFlightBooking({ userId, flightId });

    const stranger = await registerUser(harness);
    const response = await stranger.agent.get(`/api/bookings/flight/${bookingId}/policies`).expect(404);
    expect(response.body.error).toBe('NOT_FOUND');
  });

  it('answers NOT_FOUND for an unknown booking type', async () => {
    const response = await agent.get(`/api/bookings/train/${new Types.ObjectId()}/policies`).expect(404);
    expect(response.body.error).toBe('NOT_FOUND');
  });

  it('refuses an acceptance carrying a stale policy version', async () => {
    const { flightId } = await insertFlightPolicies({ policyVersion: 2 });
    const bookingId = await insertFlightBooking({ userId, flightId });

    const response = await agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: 1 })
      .expect(409);
    expect(response.body.error).toBe('VERSION_CONFLICT');
    expect(response.body.details).toEqual([{ currentVersion: 2 }]);

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(bookingId) });
    expect(stored?.policyAcceptedAt).toBeUndefined();
  });

  it('accepts the shown version, stores the snapshot and unlocks payment', async () => {
    const { flightId } = await insertFlightPolicies();
    const bookingId = await insertFlightBooking({ userId, flightId });

    const accepted = await agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: 1 })
      .expect(201);

    expect(accepted.body).toMatchObject({ bookingId, policyVersion: 1 });
    expect(accepted.body.policyAcceptedAt).toEqual(expect.any(String));

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(bookingId) });
    expect(stored?.policySnapshot).toMatchObject({
      policyVersion: 1,
      capturedAt: accepted.body.policyAcceptedAt,
      baggagePolicy: { freeBags: 1 },
    });
    expect(stored?.policyAcceptedAt).toBeInstanceOf(Date);

    const payment = await agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId })
      .expect(201);
    expect(payment.body.status).toBe('pending');
  });

  it('refuses an acceptance once the booking is no longer Pending Payment', async () => {
    const { flightId } = await insertFlightPolicies();
    const bookingId = await insertFlightBooking({ userId, flightId, status: 'expired' });

    const response = await agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: 1 })
      .expect(409);
    expect(response.body.error).toBe('VERSION_CONFLICT');
    expect(response.body.details).toEqual([{ currentStatus: 'expired' }]);
  });

  it('reads a hotel’s check-in and check-out times instead of baggage', async () => {
    const hotelId = new Types.ObjectId();
    await harness.connection.collection('hotels').insertOne({
      _id: hotelId,
      name: 'Nile Hilton',
      policyVersion: 4,
      cancellationTiers: [{ daysBefore: 2, refundPercent: 50 }],
      checkInTime: '15:00',
      checkOutTime: '11:00',
    });

    const bookingId = new Types.ObjectId();
    await harness.connection.collection('hotel_bookings').insertOne({
      _id: bookingId,
      userId: new Types.ObjectId(userId),
      hotelId,
      status: 'pending_payment',
      totalMinor: 40000,
      holdExpiresAt: new Date(Date.now() + 10 * 60_000),
      rooms: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const response = await agent.get(`/api/bookings/hotel/${bookingId}/policies`).expect(200);
    expect(response.body).toMatchObject({
      policyVersion: 4,
      checkInTime: '15:00',
      checkOutTime: '11:00',
      policyAccepted: false,
    });
    expect(response.body).not.toHaveProperty('baggagePolicy');
  });
});

describe('PAY-03 tiered refunds and the refund record (e2e)', () => {
  async function issueFixture(amountMinor: number): Promise<Fixture> {
    const { flightId } = await insertFlightPolicies();
    const bookingId = await insertFlightBooking({
      userId,
      flightId,
      status: 'confirmed',
      policyAcceptedAt: new Date(),
      totalMinor: amountMinor,
    });
    const paymentId = await insertPayment({ userId, bookingId, amountMinor });
    return { bookingId, paymentId };
  }

  it('issues the tiered amount, records it and notifies the customer', async () => {
    const { bookingId, paymentId } = await issueFixture(25000);

    const issued = await refunds.issueForCancellation({
      bookingType: 'flight',
      bookingId,
      paymentId,
      amountMinor: 18750,
      reason: 'customer_cancellation',
    });
    if (!issued) throw new Error('expected a refund for a 75% tier');

    expect(issued).toEqual({
      refundId: expect.any(String),
      stripeRefundId: expect.stringMatching(/^re_local_/),
      amountMinor: 18750,
      status: 'refunded',
    });

    const stored = await harness.connection
      .collection('refunds')
      .findOne({ _id: new Types.ObjectId(issued.refundId) });
    expect(stored).toMatchObject({
      paymentId: new Types.ObjectId(paymentId),
      bookingId: new Types.ObjectId(bookingId),
      bookingType: 'flight',
      amountMinor: 18750,
      currency: PLATFORM_CURRENCY,
      status: 'refunded',
      reason: 'customer_cancellation',
    });

    expect(await refunds.statusFor(bookingId)).toBe('refunded');

    const notifications = await harness.connection.collection('notifications').findOne({
      userId: new Types.ObjectId(userId),
      type: 'refund_issued',
      'payload.amountMinor': 18750,
    });
    expect(notifications?.payload).toMatchObject({ amountMinor: 18750, status: 'refunded' });
  });

  it('issues nothing for a 0% tier: no Stripe call and no refund row', async () => {
    const { bookingId, paymentId } = await issueFixture(25000);

    const issued = await refunds.issueForCancellation({
      bookingType: 'flight',
      bookingId,
      paymentId,
      amountMinor: 0,
      reason: 'customer_cancellation',
    });

    expect(issued).toBeNull();
    const count = await harness.connection
      .collection('refunds')
      .countDocuments({ bookingId: new Types.ObjectId(bookingId) });
    expect(count).toBe(0);
  });

  it('refuses to refund a payment that never succeeded', async () => {
    const { flightId } = await insertFlightPolicies();
    const bookingId = await insertFlightBooking({
      userId,
      flightId,
      status: 'pending_payment',
      totalMinor: 25000,
    });
    const paymentId = await insertPayment({
      userId,
      bookingId,
      amountMinor: 25000,
      status: 'pending',
    });

    await expect(
      refunds.issueForCancellation({
        bookingType: 'flight',
        bookingId,
        paymentId,
        amountMinor: 25000,
        reason: 'customer_cancellation',
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('reads a refund for its booking’s owner, an admin, and nobody else', async () => {
    const { bookingId, paymentId } = await issueFixture(25000);
    const issued = await refunds.issueForCancellation({
      bookingType: 'flight',
      bookingId,
      paymentId,
      amountMinor: 12500,
      reason: 'customer_cancellation',
    });
    if (!issued) throw new Error('expected a refund for a 50% tier');

    const own = await agent.get(`/api/refunds/${issued.refundId}`).expect(200);
    expect(own.body).toMatchObject({
      id: issued.refundId,
      paymentId,
      bookingId,
      amountMinor: 12500,
      status: 'refunded',
    });

    const stranger = await registerUser(harness);
    const hidden = await stranger.agent.get(`/api/refunds/${issued.refundId}`).expect(404);
    expect(hidden.body.error).toBe('NOT_FOUND');

    const admin = await createAdmin(harness);
    const seen = await admin.get(`/api/refunds/${issued.refundId}`).expect(200);
    expect(seen.body.id).toBe(issued.refundId);
  });

  it('requires a session and answers NOT_FOUND for an unknown refund', async () => {
    const guest = await request(harness.server).get(`/api/refunds/${new Types.ObjectId()}`);
    expect(guest.status).toBe(401);

    const response = await agent.get(`/api/refunds/${new Types.ObjectId()}`).expect(404);
    expect(response.body.error).toBe('NOT_FOUND');
  });
});
