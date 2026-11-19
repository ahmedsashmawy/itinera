import { createHmac, timingSafeEqual } from 'crypto';
import { AppError } from '../../../common/errors/app-error';
import { StripeEvent } from '../ports/stripe.port';

/** Stripe's own default; a replayed signature older than this is refused. */
const TOLERANCE_SECONDS = 300;

function invalidSignature(): AppError {
  return new AppError('VALIDATION_FAILED', 'Stripe signature verification failed.', [
    { field: 'stripe-signature', issue: 'does not match the raw request body' },
  ]);
}

/**
 * The `Stripe-Signature` scheme: `t=<unix>,v1=<hex hmac>`, signed over
 * `<t>.<raw body>`. Implemented here rather than behind a client instance so
 * the local adapter verifies exactly what the real one does, and so the e2e
 * suite can sign a payload with Stripe's test helper and nothing else.
 */
export function verifyStripeSignature(
  rawBody: string | Buffer,
  header: string | undefined,
  secret: string | undefined,
): StripeEvent {
  if (!secret) {
    throw new AppError('INTERNAL', 'STRIPE_WEBHOOK_SECRET is not configured, so no event can be verified.');
  }
  if (!header) throw invalidSignature();

  let timestamp: number | undefined;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const [key, value] = part.trim().split('=');
    if (key === 't' && value) timestamp = Number(value);
    if (key === 'v1' && value) signatures.push(value);
  }

  if (timestamp === undefined || !Number.isFinite(timestamp) || signatures.length === 0) {
    throw invalidSignature();
  }
  if (Math.abs(Date.now() / 1000 - timestamp) > TOLERANCE_SECONDS) {
    throw new AppError('VALIDATION_FAILED', 'Stripe signature has expired.', [
      { field: 'stripe-signature', issue: `older than ${TOLERANCE_SECONDS} seconds` },
    ]);
  }

  const body = typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody;
  const expected = createHmac('sha256', secret)
    .update(Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), body]))
    .digest();

  const matches = signatures.some((signature) => {
    const given = Buffer.from(signature, 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!matches) throw invalidSignature();

  try {
    const event = JSON.parse(body.toString('utf8')) as StripeEvent;
    if (!event?.id || !event?.type || !event?.data?.object?.id) throw new Error('shape');
    return event;
  } catch {
    throw new AppError('VALIDATION_FAILED', 'The request body is not a Stripe event.', [
      { field: 'body', issue: 'must be the raw Stripe event JSON' },
    ]);
  }
}
