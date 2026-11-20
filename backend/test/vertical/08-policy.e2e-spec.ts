import { Types } from 'mongoose';

import { Harness, createHarness, registerUser, RegisteredUser } from '../e2e/harness';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';
import {
  P7_WEBHOOK_SECRET,
  createIntent,
  holdAndComplete,
  intentIdFor,
  postWebhook,
  readPolicies,
  signedEvent,
  intentEvent,
} from './payment-fixtures';

// Hermetic: the local Stripe stand-in, but real signature verification.
process.env.STRIPE_WEBHOOK_SECRET = P7_WEBHOOK_SECRET;
delete process.env.STRIPE_SECRET_KEY;

/**
 * Gate B spec 8 (`PLAN.md` 4.1, PAY-02): a booking completed through P4's real
 * routes cannot create a PaymentIntent until the shown policies are accepted.
 * The second half checks that the acceptance stores the snapshot and timestamp
 * the payment path then reads.
 */
describe('Vertical spec 8 - payment before policy acceptance is refused', () => {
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

  it('refuses the intent, then allows it once the policies are accepted', async () => {
    const { bookingId } = await holdAndComplete(user, seeds);

    const refused = await user.agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId })
      .expect(409);
    expect(refused.body.error).toBe('POLICY_NOT_ACCEPTED');

    const policies = await readPolicies(user, bookingId);
    expect(policies.policyVersion).toBeGreaterThanOrEqual(1);
    expect(policies.cancellationTiers).toEqual(
      expect.arrayContaining([{ daysBefore: 30, refundPercent: 100 }]),
    );

    const accepted = await user.agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: policies.policyVersion })
      .expect(201);
    expect(accepted.body).toMatchObject({ bookingId, policyVersion: policies.policyVersion });
    expect(accepted.body.policyAcceptedAt).toEqual(expect.any(String));

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(bookingId) });
    expect(stored?.policyAcceptedAt).toBeInstanceOf(Date);
    expect(stored?.policySnapshot).toMatchObject({
      cancellationTiers: expect.arrayContaining([{ daysBefore: 30, refundPercent: 100 }]),
    });

    const created = await createIntent(user, bookingId);
    expect(created).toEqual({
      paymentId: expect.any(String),
      clientSecret: expect.any(String),
      status: 'pending',
    });
  });

  it('refuses an acceptance carrying a stale policy version', async () => {
    const { bookingId } = await holdAndComplete(user, seeds, 'Stale Policies');
    const policies = await readPolicies(user, bookingId);

    const refused = await user.agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: policies.policyVersion + 1 })
      .expect(409);
    expect(refused.body.error).toBe('VERSION_CONFLICT');
    expect(refused.body.details).toEqual([{ currentVersion: policies.policyVersion }]);

    const stillRefused = await user.agent
      .post('/api/payments')
      .send({ bookingType: 'flight', bookingId })
      .expect(409);
    expect(stillRefused.body.error).toBe('POLICY_NOT_ACCEPTED');
  });

  it('never answers in the wrong order: intent before acceptance, acceptance after payment', async () => {
    const { bookingId, totalMinor } = await holdAndComplete(user, seeds, 'Late Acceptance');
    const policies = await readPolicies(user, bookingId);
    await user.agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: policies.policyVersion })
      .expect(201);

    const intent = await createIntent(user, bookingId);
    const intentId = await intentIdFor(harness, intent.paymentId);
    const { payload, header } = signedEvent(
      intentEvent(`evt_policy_${bookingId}`, intentId, 'payment_intent.succeeded', totalMinor),
    );
    const confirmed = await postWebhook(harness, payload, header);
    expect(confirmed.status).toBe(200);

    // The booking is confirmed now, so a second acceptance is a failed
    // transition, not a silent overwrite of the stored snapshot.
    const again = await user.agent
      .post(`/api/bookings/flight/${bookingId}/accept-policies`)
      .send({ policyVersion: policies.policyVersion })
      .expect(409);
    expect(again.body.error).toBe('VERSION_CONFLICT');
    expect(again.body.details).toEqual([{ currentStatus: 'confirmed' }]);
  });
});
