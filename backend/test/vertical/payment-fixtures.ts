import request from 'supertest';
import Stripe from 'stripe';
import { Types } from 'mongoose';

import type { Harness, RegisteredUser } from '../e2e/harness';
import type { FlightSeeds } from './flight-fixtures';

/**
 * P7's shared steps for the Gate B specs: a real hold and completion through
 * P4's routes, policy acceptance and payment through P7's, and a webhook signed
 * with Stripe's test helper so no spec depends on `stripe listen`.
 */
export const P7_WEBHOOK_SECRET = 'whsec_vertical_p7_only';
export const PLATFORM_CURRENCY = 'USD';

const stripe = new Stripe('sk_test_dummy');

export interface CompletedBooking {
  bookingId: string;
  totalMinor: number;
}

export interface CreatedIntent {
  paymentId: string;
  clientSecret: string;
  status: string;
}

export async function holdAndComplete(
  user: RegisteredUser,
  seeds: FlightSeeds,
  passengerName = 'P7 Passenger',
  segment: { flightId: string; cabinId: string } = {
    flightId: String(seeds.outboundFlightId),
    cabinId: String(seeds.outboundCabinId),
  },
): Promise<CompletedBooking> {
  const held = await user.agent
    .post('/api/flight-bookings/hold')
    .send({
      segments: [segment],
      passengerCounts: { adults: 1, children: 0, infants: 0 },
    })
    .expect(201);

  const bookingId = held.body.bookingId as string;
  const completed = await user.agent
    .post('/api/flight-bookings')
    .send({
      bookingId,
      passengers: [
        {
          name: passengerName,
          dob: '1990-01-01',
          passengerType: 'adult',
          passportNo: 'P7654321',
        },
      ],
    })
    .expect(201);

  return { bookingId, totalMinor: completed.body.totalMinor as number };
}

export async function readPolicies(
  user: RegisteredUser,
  bookingId: string,
): Promise<{ policyVersion: number; cancellationTiers: unknown[] }> {
  const response = await user.agent
    .get(`/api/bookings/flight/${bookingId}/policies`)
    .expect(200);
  return response.body as { policyVersion: number; cancellationTiers: unknown[] };
}

export async function acceptPolicies(
  user: RegisteredUser,
  bookingId: string,
): Promise<{ policyVersion: number; policyAcceptedAt: string }> {
  const policies = await readPolicies(user, bookingId);
  const response = await user.agent
    .post(`/api/bookings/flight/${bookingId}/accept-policies`)
    .send({ policyVersion: policies.policyVersion })
    .expect(201);
  return response.body as { policyVersion: number; policyAcceptedAt: string };
}

export async function createIntent(
  user: RegisteredUser,
  bookingId: string,
): Promise<CreatedIntent> {
  const response = await user.agent
    .post('/api/payments')
    .send({ bookingType: 'flight', bookingId })
    .expect(201);
  return response.body as CreatedIntent;
}

/** The intent id the app stored, read back rather than guessed from the adapter. */
export async function intentIdFor(harness: Harness, paymentId: string): Promise<string> {
  const row = await harness.connection
    .collection('payments')
    .findOne({ _id: new Types.ObjectId(paymentId) });
  return String(row?.stripePaymentIntentId);
}

export function intentEvent(
  id: string,
  intentId: string,
  type: 'payment_intent.succeeded' | 'payment_intent.payment_failed',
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

export function signedEvent(event: Record<string, unknown>): {
  payload: string;
  header: string;
} {
  const payload = JSON.stringify(event);
  return {
    payload,
    header: stripe.webhooks.generateTestHeaderString({
      payload,
      secret: P7_WEBHOOK_SECRET,
    }),
  };
}

export async function postWebhook(
  harness: Harness,
  payload: string,
  header?: string,
): Promise<request.Response> {
  const call = request(harness.server)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json');
  if (header) call.set('stripe-signature', header);
  return call.send(payload);
}

/** Policies, intent, then a signed success event; returns the payment row id. */
export async function payAndConfirm(
  harness: Harness,
  user: RegisteredUser,
  booking: CompletedBooking,
  eventId = `evt_${Date.now()}_${Math.random().toString(16).slice(2)}`,
): Promise<{ paymentId: string; intentId: string }> {
  await acceptPolicies(user, booking.bookingId);
  const intent = await createIntent(user, booking.bookingId);
  const intentId = await intentIdFor(harness, intent.paymentId);

  const { payload, header } = signedEvent(
    intentEvent(eventId, intentId, 'payment_intent.succeeded', booking.totalMinor),
  );
  const response = await postWebhook(harness, payload, header);
  if (response.status !== 200) {
    throw new Error(`The signed webhook answered ${response.status}: ${JSON.stringify(response.body)}`);
  }

  return { paymentId: intent.paymentId, intentId };
}
