import { createHmac } from 'crypto';
import Stripe from 'stripe';
import { bookingReference } from '../../src/modules/payments/booking-reference';
import {
  intentIdOf,
  intentStatusToPaymentStatus,
} from '../../src/modules/payments/ports/stripe.port';
import { verifyStripeSignature } from '../../src/modules/payments/stripe/stripe-signature';
import { transitionSource } from '../../src/common/enums/booking-status';

const SECRET = 'whsec_test_local_only';

function sign(payload: string, secret = SECRET, timestamp = Math.floor(Date.now() / 1000)): string {
  const digest = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  return `t=${timestamp},v1=${digest}`;
}

const EVENT = JSON.stringify({
  id: 'evt_test_1',
  object: 'event',
  type: 'payment_intent.succeeded',
  data: { object: { id: 'pi_test_1', object: 'payment_intent', status: 'succeeded' } },
});

describe('payments helpers', () => {
  it('derives a unique, prefixed reference from the booking id', () => {
    const id = '66f1c0a1b2c3d4e5f6071829';
    expect(bookingReference('flight', id)).toBe('FL-F6071829');
    expect(bookingReference('hotel', id)).toBe('HT-F6071829');
    expect(bookingReference('flight', id)).not.toBe(bookingReference('flight', '66f1c0a1b2c3d4e5f6071830'));
  });

  it('refuses a booking id too short to make a reference', () => {
    expect(() => bookingReference('flight', 'abc')).toThrow(/at least 8 hex digits/);
  });

  it('maps intent statuses onto the three payment statuses', () => {
    expect(intentStatusToPaymentStatus('succeeded')).toBe('succeeded');
    expect(intentStatusToPaymentStatus('canceled')).toBe('failed');
    expect(intentStatusToPaymentStatus('requires_action')).toBe('pending');
    expect(intentStatusToPaymentStatus('processing')).toBe('pending');
  });

  it('reads the intent id from intent events and from charge events', () => {
    expect(
      intentIdOf({
        id: 'evt_1',
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_1' } },
      }),
    ).toBe('pi_1');
    expect(
      intentIdOf({
        id: 'evt_2',
        type: 'charge.succeeded',
        data: { object: { id: 'ch_1', payment_intent: 'pi_2' } },
      }),
    ).toBe('pi_2');
  });

  it('knows the one status each transition starts from', () => {
    expect(transitionSource('confirmed')).toBe('pending_payment');
    expect(transitionSource('expired')).toBe('pending_payment');
    expect(transitionSource('cancelled')).toBe('confirmed');
    expect(transitionSource('completed')).toBe('confirmed');
    expect(transitionSource('pending_payment')).toBeUndefined();
  });
});

describe('stripe signature verification', () => {
  it('accepts a header signed with the same secret', () => {
    expect(verifyStripeSignature(EVENT, sign(EVENT), SECRET).id).toBe('evt_test_1');
  });

  it('accepts a header produced by Stripe’s own test helper', () => {
    const stripe = new Stripe('sk_test_dummy');
    const header = stripe.webhooks.generateTestHeaderString({ payload: EVENT, secret: SECRET });
    expect(verifyStripeSignature(Buffer.from(EVENT, 'utf8'), header, SECRET).type).toBe(
      'payment_intent.succeeded',
    );
  });

  it('rejects a wrong secret and a modified body', () => {
    expect(() => verifyStripeSignature(EVENT, sign(EVENT, 'whsec_other'), SECRET)).toThrow(
      /signature verification failed/,
    );
    expect(() => verifyStripeSignature(`${EVENT} `, sign(EVENT), SECRET)).toThrow(
      /signature verification failed/,
    );
  });

  it('rejects an expired timestamp and a missing header', () => {
    const old = Math.floor(Date.now() / 1000) - 600;
    expect(() => verifyStripeSignature(EVENT, sign(EVENT, SECRET, old), SECRET)).toThrow(
      /expired/,
    );
    expect(() => verifyStripeSignature(EVENT, undefined, SECRET)).toThrow(/verification failed/);
  });

  it('refuses to verify at all without a configured secret', () => {
    expect(() => verifyStripeSignature(EVENT, sign(EVENT), undefined)).toThrow(
      /STRIPE_WEBHOOK_SECRET is not configured/,
    );
  });
});
