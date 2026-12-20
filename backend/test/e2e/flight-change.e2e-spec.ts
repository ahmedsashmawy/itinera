import { Types } from 'mongoose';
import Stripe from 'stripe';
import request from 'supertest';

import { FlightBookingModel } from '../../src/modules/flights/schemas/flight-booking.schema';
import { FlightBookingsService } from '../../src/modules/flights/flight-bookings.service';
import { addCabin, createFlight, seedAirports, seedReadyModerator } from './flight-fixtures';
import {
  Agent,
  Harness,
  createAdmin,
  createHarness,
  registerUser,
  resetDatabase,
} from './harness';

const WEBHOOK_SECRET = 'whsec_flight_change_e2e_only';
const PLATFORM_CURRENCY = 'USD';
const stripe = new Stripe('sk_test_dummy');

function signedEvent(event: Record<string, unknown>): { payload: string; header: string } {
  const payload = JSON.stringify(event);
  return {
    payload,
    header: stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }),
  };
}

function intentWebhookEvent(
  id: string,
  intentId: string,
  type: 'payment_intent.succeeded' | 'payment_intent.payment_failed' | 'payment_intent.canceled',
  amountMinor: number,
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

function postWebhook(
  harness: Harness,
  payload: string,
  header: string,
): request.Test {
  return request(harness.server)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('stripe-signature', header)
    .send(payload);
}

describe('Flight change — FLT-27 (e2e)', () => {
  let harness: Harness;
  let admin: Agent;
  let moderator: Agent;
  let airlineId: string;
  let savedWebhookSecret: string | undefined;
  let savedStripeKey: string | undefined;
  let savedReconcile: string | undefined;

  beforeAll(async () => {
    savedWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    savedStripeKey = process.env.STRIPE_SECRET_KEY;
    savedReconcile = process.env.ENABLE_PAYMENT_RECONCILE;

    process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
    delete process.env.STRIPE_SECRET_KEY;
    process.env.ENABLE_PAYMENT_RECONCILE = 'false';

    harness = await createHarness();
  });

  afterAll(async () => {
    if (savedWebhookSecret !== undefined) process.env.STRIPE_WEBHOOK_SECRET = savedWebhookSecret;
    else delete process.env.STRIPE_WEBHOOK_SECRET;
    if (savedStripeKey !== undefined) process.env.STRIPE_SECRET_KEY = savedStripeKey;
    if (savedReconcile !== undefined) process.env.ENABLE_PAYMENT_RECONCILE = savedReconcile;

    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    await seedAirports(harness);
    admin = await createAdmin(harness);
    airlineId = (
      await admin.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS' }).expect(201)
    ).body.id as string;
    moderator = await seedReadyModerator(harness, airlineId);
    await moderator
      .put(`/api/airlines/${airlineId}/cancellation-policy`)
      .send({
        cancellationTiers: [
          { daysBefore: 14, refundPercent: 100 },
          { daysBefore: 7, refundPercent: 50 },
        ],
      })
      .expect(200);
  });

  async function bookConfirmedOneWay(options: {
    priceMinor: number;
    capacity?: number;
    cabinClass?: string;
    flightNumber?: string;
    departureLocal?: string;
    arrivalLocal?: string;
  }) {
    const flight = await createFlight(moderator, {
      flightNumber: options.flightNumber ?? 'MS801',
      departureLocal: options.departureLocal ?? '2027-12-01T10:00',
      arrivalLocal: options.arrivalLocal ?? '2027-12-01T14:00',
    });
    const cabin = await addCabin(moderator, flight.id, {
      cabinClass: options.cabinClass ?? 'economy',
      capacity: options.capacity ?? 10,
      priceMinor: options.priceMinor,
    });

    const user = await registerUser(harness);
    await harness.connection
      .collection('users')
      .updateOne({ _id: new Types.ObjectId(user.id) }, { $set: { emailVerifiedAt: new Date() } });

    const held = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [{ flightId: flight.id, cabinId: cabin.id }],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
      })
      .expect(201);
    const bookingId = held.body.bookingId as string;

    await user.agent
      .post('/api/flight-bookings')
      .send({
        bookingId,
        passengers: [
          { name: 'Layla Nabil', dob: '1992-05-10', passengerType: 'adult', passportNo: 'EG998811' },
        ],
      })
      .expect(201);

    const policies = await user.agent
      .get(`/api/bookings/flight/${bookingId}/policies`)
      .expect(200);
    await user.agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: policies.body.policyVersion })
      .expect(201);

    const payment = await user.agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId })
      .expect(201);
    const paymentRow = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(payment.body.paymentId as string) });

    const evt = signedEvent(
      intentWebhookEvent(
        `evt_${new Types.ObjectId().toHexString()}`,
        String(paymentRow?.stripePaymentIntentId),
        'payment_intent.succeeded',
        options.priceMinor,
      ),
    );
    await postWebhook(harness, evt.payload, evt.header).expect(200);

    return { user, bookingId, flightId: flight.id, cabinId: cabin.id };
  }

  async function readCabin(flightId: string, cabinId: string) {
    const flight = await harness.connection
      .collection('flights')
      .findOne({ _id: new Types.ObjectId(flightId) });
    return ((flight?.cabins ?? []) as Array<{ _id: Types.ObjectId; capacity: number; available: number; held: number }>)
      .find((c) => c._id.equals(new Types.ObjectId(cabinId)))!;
  }

  it('zero-delta swaps immediately, clears assigned seat, preserves policySnapshot, and later cancel releases NEW flight', async () => {
    const initial = await bookConfirmedOneWay({ priceMinor: 20_000, capacity: 10 });
    await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: initial.cabinId, seatNo: '1A' })
      .expect(200);

    const targetFlight = await createFlight(moderator, {
      flightNumber: 'MS802',
      departureLocal: '2027-12-03T10:00',
      arrivalLocal: '2027-12-03T14:00',
    });
    const targetCabin = await addCabin(moderator, targetFlight.id, {
      cabinClass: 'economy',
      capacity: 10,
      priceMinor: 20_000,
    });

    // Airline changes cancellation policy later; existing booking must keep original policySnapshot.
    await moderator
      .put(`/api/airlines/${airlineId}/cancellation-policy`)
      .send({ cancellationTiers: [{ daysBefore: 30, refundPercent: 10 }] })
      .expect(200);

    const changed = await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: targetFlight.id, cabinId: targetCabin.id }] })
      .expect(200);

    expect(changed.body).toMatchObject({
      bookingId: initial.bookingId,
      status: 'confirmed',
      settled: true,
      deltaMinor: 0,
      totalMinor: 20_000,
    });
    expect(changed.body.segments[0].flightId).toBe(targetFlight.id);

    const oldCounters = await readCabin(initial.flightId, initial.cabinId);
    const targetCounters = await readCabin(targetFlight.id, targetCabin.id);
    expect(oldCounters).toMatchObject({ capacity: 10, available: 10, held: 0 });
    expect(targetCounters).toMatchObject({ capacity: 10, available: 9, held: 0 });

    const seatDocs = await harness.connection
      .collection('seats')
      .countDocuments({ bookingId: new Types.ObjectId(initial.bookingId) });
    expect(seatDocs).toBe(0);

    const stored = (await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(initial.bookingId) })) as FlightBookingModel | null;
    expect(stored?.passengers[0]?.seatNo).toBeUndefined();
    expect(stored?.changeHistory).toHaveLength(1);
    expect(stored?.changePending).toBeNull();
    expect(stored?.policySnapshot?.cancellationTiers).toEqual([
      { daysBefore: 14, refundPercent: 100 },
      { daysBefore: 7, refundPercent: 50 },
    ]);

    const notif = await harness.connection
      .collection('notifications')
      .findOne({ userId: new Types.ObjectId(initial.user.id), type: 'schedule_changed' });
    expect(notif).not.toBeNull();

    // Subsequent cancellation must return seats to the NEW flight, not the old one, and use preserved 100% tier.
    const cancelled = await initial.user.agent
      .post(`/api/flight-bookings/${initial.bookingId}/cancel`)
      .send({ confirm: true })
      .expect(200);
    expect(cancelled.body.refundPercent).toBe(100);
    expect(await readCabin(targetFlight.id, targetCabin.id)).toMatchObject({
      capacity: 10,
      available: 10,
      held: 0,
    });
    expect(await readCabin(initial.flightId, initial.cabinId)).toMatchObject({
      capacity: 10,
      available: 10,
      held: 0,
    });
  });

  it('higher-fare change holds target until fare_difference webhook succeeds, then swaps and notifies', async () => {
    const initial = await bookConfirmedOneWay({ priceMinor: 20_000, capacity: 8 });
    const targetFlight = await createFlight(moderator, {
      flightNumber: 'MS805',
      departureLocal: '2027-12-04T10:00',
      arrivalLocal: '2027-12-04T14:00',
    });
    const targetCabin = await addCabin(moderator, targetFlight.id, {
      cabinClass: 'economy',
      capacity: 8,
      priceMinor: 27_500,
    });

    const initiated = await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: targetFlight.id, cabinId: targetCabin.id }] })
      .expect(200);

    expect(initiated.body).toMatchObject({
      bookingId: initial.bookingId,
      status: 'confirmed',
      settled: false,
      deltaMinor: 7_500,
      totalMinor: 20_000,
      newTotalMinor: 27_500,
      paymentStatus: 'pending',
    });
    expect(typeof initiated.body.paymentId).toBe('string');
    expect(typeof initiated.body.clientSecret).toBe('string');

    // Before webhook: old flight still booked, target flight held.
    expect(await readCabin(initial.flightId, initial.cabinId)).toMatchObject({
      capacity: 8,
      available: 7,
      held: 0,
    });
    expect(await readCabin(targetFlight.id, targetCabin.id)).toMatchObject({
      capacity: 8,
      available: 7,
      held: 1,
    });

    const diffPayment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(initiated.body.paymentId as string) });
    expect(diffPayment?.purpose).toBe('fare_difference');

    const evt = signedEvent(
      intentWebhookEvent(
        `evt_${new Types.ObjectId().toHexString()}`,
        String(diffPayment?.stripePaymentIntentId),
        'payment_intent.succeeded',
        7_500,
      ),
    );
    await postWebhook(harness, evt.payload, evt.header).expect(200);

    expect(await readCabin(initial.flightId, initial.cabinId)).toMatchObject({
      capacity: 8,
      available: 8,
      held: 0,
    });
    expect(await readCabin(targetFlight.id, targetCabin.id)).toMatchObject({
      capacity: 8,
      available: 7,
      held: 0,
    });

    const detail = await initial.user.agent
      .get(`/api/flight-bookings/${initial.bookingId}`)
      .expect(200);
    expect(detail.body.totalMinor).toBe(27_500);
    expect(detail.body.segments[0].flightId).toBe(targetFlight.id);
    expect(detail.body.changeHistory).toHaveLength(1);
    expect(detail.body.changePending).toBeUndefined();

    const notif = await harness.connection
      .collection('notifications')
      .findOne({ userId: new Types.ObjectId(initial.user.id), type: 'schedule_changed' });
    expect(notif).not.toBeNull();
  });

  it('lower-fare change swaps immediately and issues Stripe refund for the difference', async () => {
    const initial = await bookConfirmedOneWay({ priceMinor: 30_000, capacity: 6 });
    const targetFlight = await createFlight(moderator, {
      flightNumber: 'MS806',
      departureLocal: '2027-12-05T10:00',
      arrivalLocal: '2027-12-05T14:00',
    });
    const targetCabin = await addCabin(moderator, targetFlight.id, {
      cabinClass: 'economy',
      capacity: 6,
      priceMinor: 21_000,
    });

    const changed = await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: targetFlight.id, cabinId: targetCabin.id }] })
      .expect(200);

    expect(changed.body).toMatchObject({
      bookingId: initial.bookingId,
      status: 'confirmed',
      settled: true,
      deltaMinor: -9_000,
      totalMinor: 21_000,
      refundStatus: 'refunded',
    });
    expect(typeof changed.body.refundId).toBe('string');

    expect(await readCabin(initial.flightId, initial.cabinId)).toMatchObject({
      capacity: 6,
      available: 6,
      held: 0,
    });
    expect(await readCabin(targetFlight.id, targetCabin.id)).toMatchObject({
      capacity: 6,
      available: 5,
      held: 0,
    });

    const refundRow = await harness.connection
      .collection('refunds')
      .findOne({ _id: new Types.ObjectId(changed.body.refundId as string) });
    expect(refundRow).toMatchObject({
      bookingId: new Types.ObjectId(initial.bookingId),
      amountMinor: 9_000,
      status: 'refunded',
    });
  });

  it('rejects full-cabin change and rolls back partial round-trip hold atomically', async () => {
    // 1. One-way full-cabin test
    const oneWay = await bookConfirmedOneWay({ priceMinor: 20_000, capacity: 5 });
    const fullTarget = await createFlight(moderator, {
      flightNumber: 'MS810',
      departureLocal: '2027-12-06T10:00',
      arrivalLocal: '2027-12-06T14:00',
    });
    const fullCabin = await addCabin(moderator, fullTarget.id, {
      cabinClass: 'economy',
      capacity: 1,
      priceMinor: 20_000,
    });
    await harness.connection.collection('flights').updateOne(
      { _id: new Types.ObjectId(fullTarget.id), 'cabins._id': new Types.ObjectId(fullCabin.id) },
      { $set: { 'cabins.$.available': 0 } },
    );

    const rejected = await oneWay.user.agent
      .patch(`/api/flight-bookings/${oneWay.bookingId}/change-flight`)
      .send({ segments: [{ flightId: fullTarget.id, cabinId: fullCabin.id }] })
      .expect(409);
    expect(rejected.body.error).toBe('INSUFFICIENT_SEATS');
    expect(await readCabin(oneWay.flightId, oneWay.cabinId)).toMatchObject({
      capacity: 5,
      available: 4,
      held: 0,
    });

    // 2. Round-trip partial atomicity: leg 0 has seats, leg 1 is full -> leg 0 must stay untouched.
    const out1 = await createFlight(moderator, {
      flightNumber: 'MS820',
      departureAirportId: 'CAI',
      arrivalAirportId: 'JFK',
      departureLocal: '2027-12-07T08:00',
      arrivalLocal: '2027-12-07T12:00',
    });
    const out1Cabin = await addCabin(moderator, out1.id, { capacity: 5, priceMinor: 20_000 });
    const ret1 = await createFlight(moderator, {
      flightNumber: 'MS821',
      departureAirportId: 'JFK',
      arrivalAirportId: 'CAI',
      departureLocal: '2027-12-10T08:00',
      arrivalLocal: '2027-12-10T22:00',
    });
    const ret1Cabin = await addCabin(moderator, ret1.id, { capacity: 5, priceMinor: 20_000 });

    const out2 = await createFlight(moderator, {
      flightNumber: 'MS822',
      departureAirportId: 'CAI',
      arrivalAirportId: 'JFK',
      departureLocal: '2027-12-08T08:00',
      arrivalLocal: '2027-12-08T12:00',
    });
    const out2Cabin = await addCabin(moderator, out2.id, { capacity: 5, priceMinor: 20_000 });
    const ret2 = await createFlight(moderator, {
      flightNumber: 'MS823',
      departureAirportId: 'JFK',
      arrivalAirportId: 'CAI',
      departureLocal: '2027-12-11T08:00',
      arrivalLocal: '2027-12-11T22:00',
    });
    const ret2Cabin = await addCabin(moderator, ret2.id, { capacity: 1, priceMinor: 20_000 });
    await harness.connection.collection('flights').updateOne(
      { _id: new Types.ObjectId(ret2.id), 'cabins._id': new Types.ObjectId(ret2Cabin.id) },
      { $set: { 'cabins.$.available': 0 } },
    );

    const rtUser = await registerUser(harness);
    await harness.connection
      .collection('users')
      .updateOne({ _id: new Types.ObjectId(rtUser.id) }, { $set: { emailVerifiedAt: new Date() } });
    const rtHold = await rtUser.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [
          { flightId: out1.id, cabinId: out1Cabin.id },
          { flightId: ret1.id, cabinId: ret1Cabin.id },
        ],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
      })
      .expect(201);
    const rtId = rtHold.body.bookingId as string;
    await rtUser.agent
      .post('/api/flight-bookings')
      .send({
        bookingId: rtId,
        passengers: [{ name: 'Nour Adel', dob: '1991-02-02', passengerType: 'adult', passportNo: 'EG12' }],
      })
      .expect(201);
    const rtPol = await rtUser.agent.get(`/api/bookings/flight/${rtId}/policies`).expect(200);
    await rtUser.agent
      .post(`/api/bookings/flight/${rtId}/accept-policies`)
      .send({ policyVersion: rtPol.body.policyVersion })
      .expect(201);
    const rtPay = await rtUser.agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId: rtId })
      .expect(201);
    const rtPayRow = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(rtPay.body.paymentId as string) });
    const rtEvt = signedEvent(
      intentWebhookEvent(
        `evt_${new Types.ObjectId().toHexString()}`,
        String(rtPayRow?.stripePaymentIntentId),
        'payment_intent.succeeded',
        40_000,
      ),
    );
    await postWebhook(harness, rtEvt.payload, rtEvt.header).expect(200);

    await rtUser.agent
      .patch(`/api/flight-bookings/${rtId}/change-flight`)
      .send({
        segments: [
          { flightId: out2.id, cabinId: out2Cabin.id },
          { flightId: ret2.id, cabinId: ret2Cabin.id },
        ],
      })
      .expect(409);

    expect(await readCabin(out2.id, out2Cabin.id)).toMatchObject({ capacity: 5, available: 5, held: 0 });
    expect(await readCabin(out1.id, out1Cabin.id)).toMatchObject({ capacity: 5, available: 4, held: 0 });
  });

  it('validates same route, same cabin class, and rejects same-flight no-op', async () => {
    const initial = await bookConfirmedOneWay({ priceMinor: 20_000, capacity: 5, cabinClass: 'economy' });

    // Different route (CAI -> LHR instead of CAI -> JFK)
    const wrongRoute = await createFlight(moderator, {
      flightNumber: 'MS830',
      departureAirportId: 'CAI',
      arrivalAirportId: 'LHR',
      departureLocal: '2027-12-04T10:00',
      arrivalLocal: '2027-12-04T14:00',
    });
    const wrongRouteCabin = await addCabin(moderator, wrongRoute.id, { cabinClass: 'economy', priceMinor: 20_000 });
    await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: wrongRoute.id, cabinId: wrongRouteCabin.id }] })
      .expect(400);

    // Same route, different cabin class
    const sameRoute = await createFlight(moderator, {
      flightNumber: 'MS831',
      departureLocal: '2027-12-05T10:00',
      arrivalLocal: '2027-12-05T14:00',
    });
    const businessCabin = await addCabin(moderator, sameRoute.id, { cabinClass: 'business', priceMinor: 40_000 });
    await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: sameRoute.id, cabinId: businessCabin.id }] })
      .expect(400);

    // Same flight and cabin (no-op)
    await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: initial.flightId, cabinId: initial.cabinId }] })
      .expect(400);
  });

  it('expires lapsed pending changes via sweep and auto-refunds a late payment webhook', async () => {
    const initial = await bookConfirmedOneWay({ priceMinor: 20_000, capacity: 6 });
    const targetFlight = await createFlight(moderator, {
      flightNumber: 'MS840',
      departureLocal: '2027-12-06T10:00',
      arrivalLocal: '2027-12-06T14:00',
    });
    const targetCabin = await addCabin(moderator, targetFlight.id, {
      cabinClass: 'economy',
      capacity: 6,
      priceMinor: 26_000,
    });

    const initiated = await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: targetFlight.id, cabinId: targetCabin.id }] })
      .expect(200);
    const paymentId = initiated.body.paymentId as string;

    // Simulate expiry past changePending.expiresAt and run sweep.
    await harness.connection.collection('flight_bookings').updateOne(
      { _id: new Types.ObjectId(initial.bookingId) },
      { $set: { 'changePending.expiresAt': new Date(Date.now() - 60_000) } },
    );

    const bookingsService = harness.app.get(FlightBookingsService);
    const swept = await bookingsService.expireLapsedChanges(new Date());
    expect(swept).toBe(1);

    expect(await readCabin(targetFlight.id, targetCabin.id)).toMatchObject({
      capacity: 6,
      available: 6,
      held: 0,
    });
    expect(await readCabin(initial.flightId, initial.cabinId)).toMatchObject({
      capacity: 6,
      available: 5,
      held: 0,
    });

    // Late payment_intent.succeeded webhook must auto-refund and keep the original booking untouched.
    const diffPayment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(paymentId) });
    const lateEvt = signedEvent(
      intentWebhookEvent(
        `evt_${new Types.ObjectId().toHexString()}`,
        String(diffPayment?.stripePaymentIntentId),
        'payment_intent.succeeded',
        6_000,
      ),
    );
    await postWebhook(harness, lateEvt.payload, lateEvt.header).expect(200);

    const stored = (await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(initial.bookingId) })) as FlightBookingModel | null;
    expect(String(stored?.segments[0]?.flightId)).toBe(initial.flightId);
    expect(stored?.changePending).toBeNull();

    const lateRefund = await harness.connection.collection('refunds').findOne({
      paymentId: new Types.ObjectId(paymentId),
      reason: 'flight_change_expired_before_payment',
    });
    expect(lateRefund).toMatchObject({ amountMinor: 6_000, status: 'refunded' });
  });

  it('keeps changePending on payment_intent.payment_failed for retry and releases only on payment_intent.canceled', async () => {
    const initial = await bookConfirmedOneWay({ priceMinor: 20_000, capacity: 6 });
    const targetFlight = await createFlight(moderator, {
      flightNumber: 'MS850',
      departureLocal: '2027-12-07T10:00',
      arrivalLocal: '2027-12-07T14:00',
    });
    const targetCabin = await addCabin(moderator, targetFlight.id, {
      cabinClass: 'economy',
      capacity: 6,
      priceMinor: 25_000,
    });

    const initiated = await initial.user.agent
      .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
      .send({ segments: [{ flightId: targetFlight.id, cabinId: targetCabin.id }] })
      .expect(200);

    const diffPayment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(initiated.body.paymentId as string) });

    const failEvt = signedEvent(
      intentWebhookEvent(
        `evt_${new Types.ObjectId().toHexString()}`,
        String(diffPayment?.stripePaymentIntentId),
        'payment_intent.payment_failed',
        5_000,
      ),
    );
    await postWebhook(harness, failEvt.payload, failEvt.header).expect(200);

    expect(await readCabin(targetFlight.id, targetCabin.id)).toMatchObject({
      capacity: 6,
      available: 5,
      held: 1,
    });
    const retried = await initial.user.agent
      .post(`/api/payments/${initiated.body.paymentId as string}/retry`)
      .send({})
      .expect(200);
    expect(retried.body.paymentId).toBe(initiated.body.paymentId);

    const cancelEvt = signedEvent(
      intentWebhookEvent(
        `evt_${new Types.ObjectId().toHexString()}`,
        String(diffPayment?.stripePaymentIntentId),
        'payment_intent.canceled',
        5_000,
      ),
    );
    await postWebhook(harness, cancelEvt.payload, cancelEvt.header).expect(200);

    expect(await readCabin(targetFlight.id, targetCabin.id)).toMatchObject({
      capacity: 6,
      available: 6,
      held: 0,
    });
    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(initial.bookingId) });
    expect(String(stored?.segments?.[0]?.flightId)).toBe(initial.flightId);
    expect(stored?.changePending).toBeNull();
  });

  it('allows only one winner under concurrent change-flight requests while preserving counter invariants', async () => {
    const initial = await bookConfirmedOneWay({ priceMinor: 20_000, capacity: 6 });
    const targetA = await createFlight(moderator, {
      flightNumber: 'MS860',
      departureLocal: '2027-12-08T10:00',
      arrivalLocal: '2027-12-08T14:00',
    });
    const cabinA = await addCabin(moderator, targetA.id, { capacity: 6, priceMinor: 25_000 });
    const targetB = await createFlight(moderator, {
      flightNumber: 'MS861',
      departureLocal: '2027-12-09T10:00',
      arrivalLocal: '2027-12-09T14:00',
    });
    const cabinB = await addCabin(moderator, targetB.id, { capacity: 6, priceMinor: 25_000 });

    const [resA, resB] = await Promise.all([
      initial.user.agent
        .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
        .send({ segments: [{ flightId: targetA.id, cabinId: cabinA.id }] }),
      initial.user.agent
        .patch(`/api/flight-bookings/${initial.bookingId}/change-flight`)
        .send({ segments: [{ flightId: targetB.id, cabinId: cabinB.id }] }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const aCounters = await readCabin(targetA.id, cabinA.id);
    const bCounters = await readCabin(targetB.id, cabinB.id);
    expect(aCounters.available + aCounters.held).toBe(aCounters.capacity);
    expect(bCounters.available + bCounters.held).toBe(bCounters.capacity);
    expect(aCounters.held + bCounters.held).toBe(1);
  });
});
