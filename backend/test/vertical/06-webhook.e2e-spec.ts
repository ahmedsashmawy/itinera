import { Types } from 'mongoose';

import { Harness, createHarness, registerUser, RegisteredUser } from '../e2e/harness';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';
import {
  P7_WEBHOOK_SECRET,
  acceptPolicies,
  createIntent,
  holdAndComplete,
  intentEvent,
  intentIdFor,
  postWebhook,
  signedEvent,
} from './payment-fixtures';

// Hermetic: the local Stripe stand-in, but real signature verification. The
// gate spec must never depend on `stripe listen`.
process.env.STRIPE_WEBHOOK_SECRET = P7_WEBHOOK_SECRET;
delete process.env.STRIPE_SECRET_KEY;

/**
 * Gate B spec 6 (`PLAN.md` 4.1, PAY-01): the webhook confirms a real held
 * booking from a payload signed with Stripe's test helper, and a replay of the
 * same event changes nothing. The signature is the only authentication.
 */
describe('Vertical spec 6 - the webhook confirms from a locally signed payload', () => {
  let harness: Harness;
  let seeds: FlightSeeds;
  let user: RegisteredUser;

  beforeAll(async () => {
    harness = await createHarness();
    seeds = await seedFlightWorld(harness.connection);
    user = await registerUser(harness);
  });

  afterAll(async () => {
    await harness?.close();
  });

  /** The outbound cabin's held counter, the number P4's confirm must release. */
  async function cabinHeld(): Promise<number | undefined> {
    const flight = await harness.connection.collection('flights').findOne(
      {
        _id: new Types.ObjectId(String(seeds.outboundFlightId)),
        'cabins._id': new Types.ObjectId(String(seeds.outboundCabinId)),
      },
      { projection: { 'cabins.$': 1 } },
    );
    return (flight as { cabins?: { held: number }[] } | null)?.cabins?.[0]?.held;
  }

  it('rejects a wrong signature and an unsigned event', async () => {
    const event = intentEvent('evt_unsigned', 'pi_whatever', 'payment_intent.succeeded', 24_500);

    const forged = await postWebhook(harness, JSON.stringify(event), 't=1,v1=deadbeef');
    expect(forged.status).toBe(400);
    expect(forged.body.error).toBe('VALIDATION_FAILED');

    const unsigned = await postWebhook(harness, JSON.stringify(event));
    expect(unsigned.status).toBe(400);
    expect(unsigned.body.error).toBe('VALIDATION_FAILED');
  });

  it('confirms the booking from a signed event, and a replay changes nothing', async () => {
    const booking = await holdAndComplete(user, seeds);
    expect(await cabinHeld()).toBe(1);
    await acceptPolicies(user, booking.bookingId);
    const intent = await createIntent(user, booking.bookingId);
    const intentId = await intentIdFor(harness, intent.paymentId);

    const eventId = `evt_vertical_confirm_${booking.bookingId}`;
    const { payload, header } = signedEvent(
      intentEvent(eventId, intentId, 'payment_intent.succeeded', booking.totalMinor),
    );

    const first = await postWebhook(harness, payload, header);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ received: true });

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.bookingId) });
    expect(stored?.status).toBe('confirmed');
    expect(stored?.reference).toMatch(/^FL-[0-9A-F]{8}$/);
    // P0: the webhook confirm moves P4's inventory in the same transaction.
    expect(stored?.held).toBe(false);
    expect(await cabinHeld()).toBe(0);

    const payment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(intent.paymentId) });
    expect(payment?.status).toBe('succeeded');

    const detail = await user.agent
      .get(`/api/flight-bookings/${booking.bookingId}`)
      .expect(200);
    expect(detail.body).toMatchObject({
      bookingId: booking.bookingId,
      status: 'confirmed',
      reference: stored?.reference,
    });

    const notifications = await harness.connection
      .collection('notifications')
      .find({ userId: new Types.ObjectId(user.id), type: 'booking_confirmed' })
      .toArray();
    expect(notifications).toHaveLength(1);

    const replay = await postWebhook(harness, payload, header);
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual({ received: true });

    const ledger = await harness.connection
      .collection('webhook_events')
      .find({ stripeEventId: eventId })
      .toArray();
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ type: 'payment_intent.succeeded', outcome: 'applied' });

    const afterReplay = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.bookingId) });
    expect(afterReplay?.reference).toBe(stored?.reference);
    expect(await cabinHeld()).toBe(0);

    const confirmedNotifications = await harness.connection
      .collection('notifications')
      .countDocuments({ userId: new Types.ObjectId(user.id), type: 'booking_confirmed' });
    expect(confirmedNotifications).toBe(1);
  });

  it('leaves the hold alive when the payment fails', async () => {
    const booking = await holdAndComplete(user, seeds, 'Failed Card');
    expect(await cabinHeld()).toBe(1);
    await acceptPolicies(user, booking.bookingId);
    const intent = await createIntent(user, booking.bookingId);
    const intentId = await intentIdFor(harness, intent.paymentId);

    const { payload, header } = signedEvent(
      intentEvent(
        `evt_vertical_failed_${booking.bookingId}`,
        intentId,
        'payment_intent.payment_failed',
        booking.totalMinor,
      ),
    );
    const response = await postWebhook(harness, payload, header);
    expect(response.status).toBe(200);

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(booking.bookingId) });
    expect(stored?.status).toBe('pending_payment');
    expect(stored?.reference).toBeUndefined();
    expect(stored?.held).toBe(true);
    expect(await cabinHeld()).toBe(1);

    const payment = await harness.connection
      .collection('payments')
      .findOne({ _id: new Types.ObjectId(intent.paymentId) });
    expect(payment?.status).toBe('failed');

    const retried = await user.agent
      .post(`/api/payments/${intent.paymentId}/retry`)
      .expect(200);
    expect(retried.body.clientSecret).toBe(intent.clientSecret);
  });
});
