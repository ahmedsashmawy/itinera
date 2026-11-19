import { randomBytes } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import {
  CreateIntentInput,
  PaymentIntentView,
  StripeEvent,
  StripePort,
  StripeRefundView,
} from '../ports/stripe.port';
import { verifyStripeSignature } from '../stripe/stripe-signature';

interface LocalIntent extends PaymentIntentView {
  clientSecret: string;
}

/**
 * Stand-in for Stripe when there is no `STRIPE_SECRET_KEY` (tests, and a first
 * run before the account exists). Intent ids and secrets are synthetic, but
 * signatures are verified for real against STRIPE_WEBHOOK_SECRET, so a spec that
 * signs a payload with Stripe's test helper exercises the production path.
 */
@Injectable()
export class LocalStripeAdapter implements StripePort {
  private readonly intents = new Map<string, LocalIntent>();

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  async createIntent(input: CreateIntentInput): Promise<LocalIntent> {
    const id = `pi_local_${new Types.ObjectId().toHexString()}`;
    const intent: LocalIntent = {
      id,
      status: 'requires_payment_method',
      amountMinor: input.amountMinor,
      currency: input.currency.toUpperCase(),
      clientSecret: `${id}_secret_${randomBytes(8).toString('hex')}`,
    };
    this.intents.set(id, intent);
    return intent;
  }

  async retrieveIntent(intentId: string): Promise<PaymentIntentView | null> {
    return this.intents.get(intentId) ?? null;
  }

  async cancelIntent(intentId: string): Promise<PaymentIntentView | null> {
    const intent = this.intents.get(intentId);
    if (!intent) return null;
    const canceled: LocalIntent = { ...intent, status: 'canceled' };
    this.intents.set(intentId, canceled);
    return canceled;
  }

  async refund(): Promise<StripeRefundView> {
    return { id: `re_local_${randomBytes(12).toString('hex')}`, status: 'succeeded' };
  }

  /**
   * The stand-in has no card to confirm, so a spec (or a manual demo without a
   * Stripe account) says the intent succeeded and reconcile has something to
   * find. Only this adapter exposes it; the real one never needs it.
   */
  markSucceeded(intentId: string): void {
    const intent = this.intents.get(intentId);
    if (intent) this.intents.set(intentId, { ...intent, status: 'succeeded' });
  }

  verifyWebhook(rawBody: string | Buffer, signature: string | undefined): StripeEvent {
    const event = verifyStripeSignature(
      rawBody,
      signature,
      this.config.get<string>('STRIPE_WEBHOOK_SECRET'),
    );

    // A local Stripe that reports `succeeded` in an event and still says
    // `requires_payment_method` on lookup would make reconcile disagree with
    // the webhook, so the stand-in keeps the two in step.
    if (event.type.startsWith('payment_intent.')) {
      const intent = this.intents.get(event.data.object.id);
      const status = event.data.object.status;
      if (intent && status === 'succeeded') {
        this.intents.set(intent.id, { ...intent, status: 'succeeded' });
      }
    }

    return event;
  }
}
