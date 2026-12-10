import { apiFetch } from '@/lib/api/client';
import { estimateFareTotalMinor } from './pricing';
import type {
  BookingType,
  PassengerCounts,
  RefundStatus,
} from './my-bookings-types';

/**
 * FLT-27 — pure URL/payload/outcome helpers for the flight-change drawer.
 * Keeping them out of the component makes the three fare-delta branches and
 * the 409 error translations unit-testable without a Stripe account.
 */

export interface ChangeBooking {
  bookingId: string;
  reference?: string;
  type: BookingType;
  totalMinor: number;
  passengerCounts: PassengerCounts;
  changePending?: { expiresAt: string } | null;
  segments: Array<{
    departureAirportId?: string;
    arrivalAirportId?: string;
    cabinClass: string;
    departureUtc?: string;
    arrivalUtc?: string;
    departureTimeZone?: string;
  }>;
}

export interface ChangeSelection {
  flightId: string;
  cabinId: string;
  priceMinor: number;
}

export interface ChangeFlightResult {
  bookingId: string;
  reference?: string;
  status: string;
  settled: boolean;
  deltaMinor: number;
  totalMinor: number;
  newTotalMinor?: number;
  refundId?: string;
  refundStatus?: RefundStatus;
  paymentId?: string;
  clientSecret?: string;
  paymentStatus?: string;
  expiresAt?: string;
}

export type ChangeOutcome =
  | { kind: 'same'; totalMinor: number }
  | { kind: 'refund'; totalMinor: number; refundId?: string; refundStatus?: RefundStatus }
  | {
      kind: 'payment';
      paymentId: string;
      clientSecret: string;
      paymentStatus?: string;
      expiresAt?: string;
      newTotalMinor?: number;
      deltaMinor: number;
    }
  | { kind: 'unexpected' };

export interface ChangeErrorInfo {
  message: string;
  login: boolean;
  refresh: boolean;
}

/** Only hand a real Stripe-shaped secret to `<Elements>`; local adapters emit
 * a `pi_local_...` stand-in that Stripe.js rejects by throwing during render. */
export function isStripeClientSecret(secret: string | undefined): boolean {
  return Boolean(secret && /^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(secret));
}

/** Why a change control must be disabled, computed server-side once per render. */
export function changeBlockReasonFor(booking: ChangeBooking, now: Date = new Date()): string {
  if (booking.changePending) {
    return 'A flight change is already in progress for this booking.';
  }
  const firstDeparture = booking.segments[0]?.departureUtc;
  if (!firstDeparture || Date.parse(firstDeparture) <= now.getTime()) {
    return 'Departure has passed, so this flight can no longer be changed.';
  }
  return '';
}

/** The departure airport's calendar date, in its own IANA zone (`YYYY-MM-DD`). */
export function localDateIso(utcIso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(utcIso));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/**
 * A change search is locked to the booked route and cabin class. Passenger
 * counts are sent as adults/children/infants; `passengers` is deliberately
 * omitted so it cannot override them (P4 §8).
 */
export function buildChangeSearchQuery(
  booking: ChangeBooking,
  departureDate: string,
  returnDate?: string,
  page = 1,
): string {
  const first = booking.segments[0];
  const query = new URLSearchParams({
    departureAirportId: first?.departureAirportId ?? '',
    arrivalAirportId: first?.arrivalAirportId ?? '',
    departureDate,
    adults: String(booking.passengerCounts.adults),
    children: String(booking.passengerCounts.children),
    infants: String(booking.passengerCounts.infants),
    cabinClass: first?.cabinClass ?? '',
    sort: 'price',
    page: String(page),
  });
  if (booking.type === 'round_trip' && returnDate) query.set('returnDate', returnDate);
  return query.toString();
}

/** One target per booked segment, in the booking's original order. */
export function buildChangePayload(
  selections: ChangeSelection[],
  type: BookingType,
): { segments: Array<{ flightId: string; cabinId: string }> } {
  const expected = type === 'round_trip' ? 2 : 1;
  if (selections.length !== expected) {
    throw new Error(`Select ${expected} ${expected === 1 ? 'flight' : 'flights'} to change.`);
  }
  if (selections.some((item) => !item.flightId || !item.cabinId)) {
    throw new Error('Each replacement needs a flight and a cabin.');
  }
  return {
    segments: selections.map(({ flightId, cabinId }) => ({ flightId, cabinId })),
  };
}

/** Fare-only preview; the PATCH response remains authoritative. */
export function estimateChangeFare(
  selections: ChangeSelection[],
  counts: PassengerCounts,
  currentTotalMinor: number,
): { estimatedTotalMinor: number; deltaMinor: number } {
  const estimatedTotalMinor = estimateFareTotalMinor(
    selections.map((selection) => selection.priceMinor),
    counts,
  );
  return { estimatedTotalMinor, deltaMinor: estimatedTotalMinor - currentTotalMinor };
}

export function classifyChangeResult(result: ChangeFlightResult): ChangeOutcome {
  if (result.settled && result.deltaMinor === 0) {
    return { kind: 'same', totalMinor: result.totalMinor };
  }
  if (result.settled && result.deltaMinor < 0) {
    return {
      kind: 'refund',
      totalMinor: result.totalMinor,
      refundId: result.refundId,
      refundStatus: result.refundStatus,
    };
  }
  if (!result.settled && result.deltaMinor > 0 && result.clientSecret && result.paymentId) {
    return {
      kind: 'payment',
      paymentId: result.paymentId,
      clientSecret: result.clientSecret,
      paymentStatus: result.paymentStatus,
      expiresAt: result.expiresAt,
      newTotalMinor: result.newTotalMinor,
      deltaMinor: result.deltaMinor,
    };
  }
  return { kind: 'unexpected' };
}

export function mapChangeError(error: {
  status?: number;
  code?: string;
  message?: string;
}): ChangeErrorInfo {
  const message = error.message ?? '';
  if (error.status === 401) {
    return { message: 'Your session expired. Sign in to continue.', login: true, refresh: false };
  }
  if (error.code === 'FLIGHT_DEPARTING' || (error.code === 'VERSION_CONFLICT' && /depart/i.test(message))) {
    return {
      message: 'This flight has already departed and can no longer be changed.',
      login: false,
      refresh: true,
    };
  }
  if (error.code === 'VERSION_CONFLICT') {
    return {
      message: 'This booking changed while you were choosing. Review the latest details and try again.',
      login: false,
      refresh: true,
    };
  }
  if (error.code === 'INSUFFICIENT_SEATS') {
    return {
      message: 'Those seats were taken while you were choosing. Search again for another flight.',
      login: false,
      refresh: false,
    };
  }
  if (error.code === 'VALIDATION_FAILED' || error.code === 'FLIGHT_NOT_BOOKABLE') {
    return { message, login: false, refresh: false };
  }
  return {
    message: message || 'The flight could not be changed. Try again in a moment.',
    login: false,
    refresh: false,
  };
}

/**
 * Poll the server after `confirmPayment` because Stripe's browser result is not
 * the source of truth; the webhook settles the booking. Injecting the fetcher
 * and clock keeps the timeout/recovery behaviour testable.
 */
export async function pollPaymentStatus(
  paymentId: string,
  options: {
    fetcher?: (id: string) => Promise<{ status: string }>;
    timeoutMs?: number;
    intervalMs?: number;
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
  } = {},
): Promise<'succeeded' | 'failed' | 'timeout'> {
  const fetcher =
    options.fetcher ??
    ((id: string) =>
      apiFetch<{ id: string; status: string }>(`/api/payments/${encodeURIComponent(id)}`, {
        cache: 'no-store',
      }));
  const timeoutMs = options.timeoutMs ?? 60_000;
  const intervalMs = options.intervalMs ?? 1_500;
  const now = options.now ?? Date.now;
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms)));
  const deadline = now() + timeoutMs;

  for (;;) {
    const payment = await fetcher(paymentId);
    if (payment.status === 'succeeded') return 'succeeded';
    if (payment.status === 'failed') return 'failed';
    if (now() >= deadline) return 'timeout';
    await sleep(intervalMs);
  }
}
