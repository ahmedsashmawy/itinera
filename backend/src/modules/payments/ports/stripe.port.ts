import { BookingType, PaymentPurpose, PaymentStatus } from '../../../database/schemas/payment.schema';

/**
 * Stripe is reached through this seam for one reason: the e2e suite must not
 * need a live account or `stripe listen` (P7.md 6, Spec 6). `StripeAdapter`
 * talks to the API; `LocalStripeAdapter` keeps intents in memory and still
 * verifies real signatures, so the webhook spec is the same test either way.
 */
export const STRIPE = Symbol('STRIPE');

export const INTENT_STATUSES = [
  'requires_payment_method',
  'requires_confirmation',
  'requires_action',
  'processing',
  'requires_capture',
  'canceled',
  'succeeded',
] as const;

export type IntentStatus = (typeof INTENT_STATUSES)[number];

export interface PaymentIntentView {
  id: string;
  status: IntentStatus;
  amountMinor: number;
  currency: string;
  clientSecret?: string;
}

export interface StripeRefundView {
  id: string;
  status: 'pending' | 'succeeded' | 'failed' | 'canceled' | 'requires_action';
}

/** The slice of a Stripe event this lane reads; the rest is not trusted or stored. */
export interface StripeEvent {
  id: string;
  type: string;
  data: {
    object: {
      id: string;
      status?: string;
      payment_intent?: string | null;
      amount?: number;
      currency?: string;
      metadata?: Record<string, string>;
    };
  };
}

export interface CreateIntentInput {
  amountMinor: number;
  currency: string;
  bookingType: BookingType;
  bookingId: string;
  userId: string;
  purpose?: PaymentPurpose;
  idempotencyKey?: string;
}

export interface StripePort {
  createIntent(input: CreateIntentInput): Promise<PaymentIntentView & { clientSecret: string }>;
  retrieveIntent(intentId: string): Promise<PaymentIntentView | null>;
  cancelIntent(intentId: string): Promise<PaymentIntentView | null>;
  refund(input: { paymentIntentId: string; amountMinor: number; reason: string }): Promise<StripeRefundView>;
  /** Throws `VALIDATION_FAILED` when the signature does not match the raw body. */
  verifyWebhook(rawBody: string | Buffer, signature: string | undefined): StripeEvent;
}

/**
 * payments.status is the three-value enum from api-conventions 9; an intent
 * that is still awaiting a card is `pending`, and a cancelled one never became
 * a payment, which the schema records as `failed`.
 */
export function intentStatusToPaymentStatus(status: IntentStatus): PaymentStatus {
  if (status === 'succeeded') return 'succeeded';
  if (status === 'canceled') return 'failed';
  return 'pending';
}

/** The intent an event is about: `payment_intent.*` events carry it as the object. */
export function intentIdOf(event: StripeEvent): string | undefined {
  if (event.type.startsWith('payment_intent.')) return event.data.object.id;
  return event.data.object.payment_intent ?? undefined;
}
