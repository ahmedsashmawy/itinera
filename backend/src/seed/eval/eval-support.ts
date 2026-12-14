import { createHash } from 'crypto';
import Stripe from 'stripe';

/**
 * Shared primitives for the evaluation seed/reset scripts. Nothing here reads
 * a secret except the Stripe key, which is passed straight to the SDK and is
 * never logged. All identifiers are derived from stable keys, so a second run
 * upserts the same documents instead of creating duplicates.
 */

export const DEFAULT_EVAL_DATE = '2026-12-14';
export const EVAL_PASSWORD = 'EvalPass123!';
export const EVAL_CURRENCY = 'EGP';
export const EVAL_NAMESPACE = 'itinera-eval-v1';

/** Accounts the evaluator logs in as. The admin comes from SEED_ADMIN_*. */
export const EVAL_EMAILS = {
  U1: 'u1.eval@travel.local',
  U2: 'u2.eval@travel.local',
  U3: 'u3.eval@travel.local',
  U4: 'u4.eval@travel.local',
  U5: 'u5.eval@travel.local',
  U6: 'u6.eval@travel.local',
  U7: 'u7.eval@travel.local',
  M1: 'm1.eval@travel.local',
  M2: 'm2.eval@travel.local',
  M3: 'm3.eval@travel.local',
  M4: 'm4.eval@travel.local',
  M5: 'm5.eval@travel.local',
} as const;

/** Deliberately NOT seeded: the evaluator creates these live (ADM-S01). */
export const EVAL_NEW_MOD_EMAIL = 'new-mod.eval@travel.local';
export const EVAL_NEW_MOD_PASSWORD = 'NewMod123!';
export const EVAL_LIVE_AIRLINE = { name: 'Eval Live Airline', code: 'EVL' } as const;
export const EVAL_LIVE_HOTEL = {
  name: 'Eval Live Hotel',
  address: '1 Eval Street, Cairo',
  cityId: 'cairo',
  countryCode: 'EG',
} as const;

export interface EvalArgs {
  /** Evaluation date D, YYYY-MM-DD. */
  date: string;
  /** Only re-apply the time-sensitive rows (lock, holds, idle session). */
  reapplyOnly: boolean;
  /** Use synthetic test intent ids when STRIPE_SECRET_KEY is not configured. */
  allowLocalStripe: boolean;
}

/** `--date YYYY-MM-DD`, `--reapply-only`, `--allow-local-stripe`; EVAL_DATE as fallback. */
export function parseEvalArgs(argv: string[]): EvalArgs {
  let date = process.env.EVAL_DATE?.trim() || DEFAULT_EVAL_DATE;
  const dateIndex = argv.indexOf('--date');
  if (dateIndex >= 0) {
    date = argv[dateIndex + 1] ?? '';
    if (!date || date.startsWith('--')) {
      throw new Error('--date needs a YYYY-MM-DD value.');
    }
  }
  if (!isCalendarDate(date)) {
    throw new Error(`Evaluation date must be YYYY-MM-DD (received "${date}").`);
  }
  return {
    date,
    reapplyOnly: argv.includes('--reapply-only'),
    allowLocalStripe: argv.includes('--allow-local-stripe'),
  };
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() + 1 === month &&
    probe.getUTCDate() === day
  );
}

/** D+N as a calendar date string, computed in UTC so no zone drift creeps in. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function compactDate(date: string): string {
  return date.replace(/-/g, '');
}

/** Stable 24-hex ObjectId from a seed key, independent of the evaluation date. */
export function evalId(key: string): string {
  return createHash('sha256').update(`${EVAL_NAMESPACE}:${key}`).digest('hex').slice(0, 24);
}

/** Deterministic booking reference, tied to D so different dates do not collide. */
export function evalRef(kind: 'flight' | 'hotel', date: string, key: string): string {
  const prefix = kind === 'flight' ? 'FL' : 'HT';
  return `${prefix}-${compactDate(date)}-${key}`;
}

/** EGP/USD minor units (100 to the unit). */
export function minor(amount: number): number {
  return Math.round(amount * 100);
}

function hash(value: string): string {
  return createHash('sha256').update(`${EVAL_NAMESPACE}:${value}`).digest('hex');
}

/**
 * Real Stripe test-mode client, or a clearly-marked synthetic stand-in used by
 * unit tests via --allow-local-stripe. Synthetic ids are deterministic so an
 * idempotent re-run does not churn the database.
 */
export class EvalStripe {
  private readonly client?: Stripe;
  private readonly runToken: string;

  constructor(
    private readonly secretKey: string | undefined,
    private readonly allowLocal: boolean,
    private readonly date: string,
    runToken = 'stable',
  ) {
    if (!secretKey && !allowLocal) {
      throw new Error(
        'STRIPE_SECRET_KEY is not configured. Set a sk_test_/rk_test_ key, or pass --allow-local-stripe for synthetic test ids.',
      );
    }
    if (secretKey && !/^(sk_test_|rk_test_)/.test(secretKey)) {
      throw new Error('Evaluation seeding requires a Stripe test-mode key (sk_test_ or rk_test_).');
    }
    this.client = secretKey ? new Stripe(secretKey) : undefined;
    this.runToken = runToken;
  }

  get isLocal(): boolean {
    return this.client === undefined;
  }

  /** Give a re-apply its own idempotency scope so a cancelled intent is not reused. */
  withRunToken(token: string): EvalStripe {
    return new EvalStripe(this.secretKey, this.allowLocal, this.date, token);
  }

  private idem(key: string): string {
    return `eval:${this.date}:${this.runToken}:${key}`;
  }

  /** Create and confirm a real test intent with pm_card_visa. */
  async confirmIntent(key: string, amountMinor: number): Promise<string> {
    if (!this.client) return `pi_evallocal_${hash(`intent:${key}`).slice(0, 24)}`;
    const intent = await this.client.paymentIntents.create(
      {
        amount: amountMinor,
        currency: 'egp',
        payment_method_types: ['card'],
        payment_method: 'pm_card_visa',
        confirm: true,
        metadata: { evalSeed: this.date, seedKey: key },
      },
      { idempotencyKey: this.idem(`intent:${key}`) },
    );
    return intent.id;
  }

  /** Create an intent but leave it awaiting a payment method (a live hold). */
  async pendingIntent(key: string, amountMinor: number): Promise<string> {
    if (!this.client) return `pi_evallocal_${hash(`pending:${key}`).slice(0, 24)}`;
    const intent = await this.client.paymentIntents.create(
      {
        amount: amountMinor,
        currency: 'egp',
        payment_method_types: ['card'],
        metadata: { evalSeed: this.date, seedKey: key },
      },
      { idempotencyKey: this.idem(`pending:${key}`) },
    );
    return intent.id;
  }

  async cancelIntent(key: string, intentId: string): Promise<void> {
    if (!this.client) return;
    if (!intentId.startsWith('pi_')) return;
    try {
      await this.client.paymentIntents.cancel(intentId, { idempotencyKey: this.idem(`cancel:${key}`) });
    } catch (error) {
      // An already-cancelled intent is the desired end state, not a failure.
      if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) throw error;
    }
  }

  async refund(key: string, intentId: string, amountMinor: number): Promise<string> {
    if (!this.client) return `re_evallocal_${hash(`refund:${key}`).slice(0, 24)}`;
    const refund = await this.client.refunds.create(
      {
        payment_intent: intentId,
        amount: amountMinor,
        reason: 'requested_by_customer',
        metadata: { evalSeed: this.date, seedKey: key },
      },
      { idempotencyKey: this.idem(`refund:${key}`) },
    );
    return refund.id;
  }
}
