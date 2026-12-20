'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PageLoading } from '@/components/shared/page-loading';
import { Spinner } from '@/components/shared/spinner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { apiFetch } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { BookingSummary, PolicyTerms } from './booking-summary';
import {
  toCheckoutBooking,
  type CheckoutBooking,
  type CheckoutPolicies,
  type PaymentStatus,
} from './checkout-types';
import { PaymentMonitor, RefundSummary } from './payment-status';
import { StripePaymentForm } from './stripe-payment-form';

export interface BookingCheckoutPanelProps {
  bookingType: 'flight' | 'hotel';
  bookingId: string;
}

type InitialData = { booking: CheckoutBooking; policies: CheckoutPolicies | null };
type Intent = { paymentId: string; clientSecret: string; status: PaymentStatus };
type Stage =
  | { kind: 'review' }
  | { kind: 'card'; intent: Intent }
  | { kind: 'declined'; id: string; message: string }
  | { kind: 'confirming'; id: string };

export function BookingCheckoutPanel(props: BookingCheckoutPanelProps) {
  return <Checkout key={`${props.bookingType}/${props.bookingId}`} {...props} />;
}

export function CheckoutWithData({ booking, policies, ...props }: BookingCheckoutPanelProps & InitialData) {
  return (
    <Checkout key={`${props.bookingType}/${props.bookingId}`} {...props} initial={{ booking, policies }} />
  );
}

function useHoldCountdown(expiresAt?: string) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!expiresAt) return;
    const expiry = Date.parse(expiresAt);
    const tick = () => setSeconds(Math.max(0, Math.ceil((expiry - Date.now()) / 1000)));
    const start = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [expiresAt]);
  return seconds;
}

function clearPaymentReference() {
  const url = new URL(window.location.href);
  url.searchParams.delete('paymentId');
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

function Checkout({
  bookingType,
  bookingId,
  initial,
}: BookingCheckoutPanelProps & { initial?: InitialData }) {
  const { user, isLoading, redirectToLogin } = useAuth();
  const cache = useQueryClient();
  const search = useSearchParams();
  const encoded = encodeURIComponent(bookingId);
  const policyUrl = `/api/bookings/${bookingType}/${encoded}`;
  const policyKey = ['checkout-policies', user?.id, bookingType, bookingId];
  const checkboxId = useId();
  const [stage, setStage] = useState<Stage>({ kind: 'review' });
  const [busy, setBusy] = useState(false);
  const pendingAction = useRef(false);
  const [message, setMessage] = useState('');
  const [serverExpired, setServerExpired] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const bookingQuery = useQuery({
    queryKey: ['checkout-booking', user?.id, bookingType, bookingId],
    queryFn: async ({ signal }) =>
      toCheckoutBooking(
        await apiFetch<CheckoutBooking>(`/api/${bookingType}-bookings/${encoded}`, { signal }),
      ),
    initialData: initial?.booking,
    enabled: user?.role === 'user',
    retry: false,
  });
  const policyQuery = useQuery({
    queryKey: policyKey,
    queryFn: ({ signal }) => apiFetch<CheckoutPolicies>(`${policyUrl}/policies`, { signal }),
    initialData: initial?.policies ?? undefined,
    enabled: user?.role === 'user' && (bookingQuery.data?.status === 'pending_payment' || !bookingQuery.data),
    retry: false,
  });
  const policies = policyQuery.data;
  const booking = bookingQuery.data;
  const seconds = useHoldCountdown(booking?.status === 'pending_payment' ? booking.holdExpiresAt : undefined);
  const expired =
    serverExpired ||
    booking?.status === 'expired' ||
    (booking?.status === 'pending_payment' && seconds === 0);
  const payable = booking?.status === 'pending_payment' && !expired;
  // Re-book from where the hold failed, not from a blank search page. Airport
  // ids on a booking are IATA codes, which the flight search parser accepts.
  const rebookHref = (() => {
    const fallback = '/flights';
    if (!booking || !('segments' in booking) || !booking.segments.length) return fallback;
    const leg = booking.segments[0];
    if (!leg.departureAirportId || !leg.arrivalAirportId) return fallback;
    try {
      const departureDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: leg.departureTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(leg.departureUtc));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(departureDate)) return fallback;
      const params = new URLSearchParams({
        departureAirportId: leg.departureAirportId,
        arrivalAirportId: leg.arrivalAirportId,
        departureDate,
      });
      return `/flights?${params.toString()}`;
    } catch {
      // A corrupt zone or timestamp must never take down the whole checkout.
      return fallback;
    }
  })();
  const canAct = user?.role === 'user' && !isLoading && !user.mustChangePassword;
  const canPay =
    canAct && payable && policies?.policyAccepted === true && !policyQuery.error && !bookingQuery.error;
  const returnedId = search.get('paymentId');
  const paymentId = stage.kind === 'confirming' ? stage.id : stage.kind === 'review' ? returnedId : null;
  const unauthorized = [bookingQuery.error, policyQuery.error].some(
    (error) => error instanceof ApiRequestError && error.status === 401,
  );
  useEffect(() => {
    if ((!user && !isLoading) || unauthorized) redirectToLogin();
  }, [isLoading, user, unauthorized, redirectToLogin]);

  async function perform(action: () => Promise<void>) {
    if (pendingAction.current) return;
    if (booking?.holdExpiresAt && Date.parse(booking.holdExpiresAt) <= Date.now()) {
      setServerExpired(true);
      return;
    }
    pendingAction.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.status === 401) redirectToLogin();
        else if (error.code === 'HOLD_EXPIRED') setServerExpired(true);
        else if (error.code === 'VERSION_CONFLICT' || error.code === 'POLICY_NOT_ACCEPTED') {
          setStage({ kind: 'review' });
          clearPaymentReference();
          setMessage(
            error.code === 'POLICY_NOT_ACCEPTED'
              ? 'Review and accept the provider policies before paying.'
              : 'Your booking or its policies changed. Review the latest details before continuing.',
          );
          await Promise.all([bookingQuery.refetch(), policyQuery.refetch()]);
        } else setMessage(error.message);
      } else {
        setMessage('We could not reach checkout. Check your connection and try again.');
      }
    } finally {
      pendingAction.current = false;
      setBusy(false);
    }
  }

  function acceptPolicies() {
    if (!canAct || !payable || !policies || policyQuery.error) return;
    const body: components['schemas']['AcceptPoliciesDto'] = { policyVersion: policies.policyVersion };
    void perform(async () => {
      const acceptance = await apiFetch<{ policyVersion: number; policyAcceptedAt: string }>(
        `${policyUrl}/accept-policies`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        },
      );
      cache.setQueryData<CheckoutPolicies>(policyKey, { ...policies, ...acceptance, policyAccepted: true });
    });
  }

  function startPayment(retryId?: string) {
    if (!canPay) return;
    void perform(async () => {
      const body: components['schemas']['CreatePaymentDto'] = { bookingType, bookingId };
      const intent = retryId
        ? await apiFetch<Intent>(`/api/payments/${encodeURIComponent(retryId)}/retry`, { method: 'POST' })
        : await apiFetch<Intent>('/api/payments', { method: 'POST', body: JSON.stringify(body) });
      if (intent.status === 'succeeded') {
        setStage({ kind: 'confirming', id: intent.paymentId });
      } else if (intent.status === 'failed') {
        clearPaymentReference();
        setStage({
          kind: 'declined',
          id: intent.paymentId,
          message: 'Payment failed. You can try another card while the hold is active.',
        });
      } else if (intent.clientSecret) {
        clearPaymentReference();
        setStage({ kind: 'card', intent });
      } else {
        setMessage('Card payment could not be opened. Please try again.');
      }
    });
  }

  if ((isLoading && !initial && !user) || (!booking && bookingQuery.isLoading)) {
    return <PageLoading variant="editor" label="Loading booking and policies…" />;
  }
  if ((!isLoading && !user) || unauthorized) return <p role="status">Opening sign-in…</p>;
  if (user && user.role !== 'user') return <p role="alert">A traveler account is required for checkout.</p>;
  if (!booking || bookingQuery.error)
    return (
      <div className="space-y-2">
        <p role="alert">{bookingQuery.error?.message || 'This booking could not be loaded.'}</p>
        <Button variant="outline" onClick={() => void bookingQuery.refetch()}>
          Reload booking
        </Button>
      </div>
    );

  // Confirmed/Completed bookings have already been paid; they must never be
  // described as bookings that "do not require a payment".
  const paid = booking.status === 'confirmed' || booking.status === 'completed';

  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-8">
      <div className="order-2 min-w-0 space-y-6 lg:order-1">
        {expired && (
          <section className="space-y-2">
            <h2 className="font-display text-2xl">Hold expired</h2>
            <p>
              The {bookingType === 'flight' ? 'seats have' : 'rooms have'} been released. Search again to see
              current availability.{' '}
              <Link href="/help#hold" className="text-primary underline-offset-4 hover:underline">
                What is a hold?
              </Link>
            </p>
            <Button asChild variant="accent">
              <Link href={bookingType === 'flight' ? rebookHref : '/hotels'}>
                {bookingType === 'flight' ? 'Search this route again' : 'Search hotels again'}
              </Link>
            </Button>
          </section>
        )}
        {payable && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl">Provider policies</h2>
            {policyQuery.error ? (
              <div className="space-y-2">
                <p role="alert">{policyQuery.error.message}</p>
                <Button variant="outline" onClick={() => void policyQuery.refetch()}>
                  Reload policies
                </Button>
              </div>
            ) : policies ? (
              <>
                <PolicyTerms policies={policies} />
                <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-3">
                  <Checkbox
                    id={checkboxId}
                    checked={policies.policyAccepted}
                    onCheckedChange={(checked) => {
                      if (checked === true) acceptPolicies();
                    }}
                    disabled={!canAct || busy || policies.policyAccepted}
                    required
                  />
                  <label htmlFor={checkboxId} className="cursor-pointer text-sm font-medium">
                    I accept the provider policies
                  </label>
                </div>
              </>
            ) : (
              <p role="status">Loading policies…</p>
            )}
          </section>
        )}
        <AnimatePresence initial={false}>
          {message && (
            <m.p
              key="message"
              role="alert"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="rounded-md border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger"
            >
              {message}
            </m.p>
          )}
        </AnimatePresence>
        {(payable || paymentId) && (
          <section aria-label="Payment" className="space-y-3 border-t border-border pt-5">
            <h2 className="font-display text-2xl">Payment</h2>
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={paymentId ? `monitor-${paymentId}` : stage.kind}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: shouldReduceMotion ? 0.14 : 0.22, ease: [0.23, 1, 0.32, 1] }}
              >
                {paymentId ? (
                  <PaymentMonitor
                    key={paymentId}
                    bookingType={bookingType}
                    bookingId={bookingId}
                    paymentId={paymentId}
                    canRetry={canPay}
                    busy={busy}
                    recovered={stage.kind === 'review'}
                    onRetry={() => startPayment(paymentId)}
                    onDismiss={() => {
                      clearPaymentReference();
                      setStage({ kind: 'review' });
                    }}
                  />
                ) : stage.kind === 'declined' ? (
                  <>
                    <p role="alert" className="text-status-danger">
                      {stage.message}
                    </p>
                    <Button variant="accent" disabled={busy || !canPay} onClick={() => startPayment(stage.id)}>
                      {busy && <Spinner />}
                      Try another card
                    </Button>
                  </>
                ) : stage.kind === 'card' && canPay ? (
                  <StripePaymentForm
                    clientSecret={stage.intent.clientSecret}
                    paymentId={stage.intent.paymentId}
                    bookingType={bookingType}
                    bookingId={bookingId}
                    onSubmitted={() => setStage({ kind: 'confirming', id: stage.intent.paymentId })}
                    onDeclined={(reason) => {
                      clearPaymentReference();
                      setStage({ kind: 'declined', id: stage.intent.paymentId, message: reason });
                    }}
                  />
                ) : (
                  <Button variant="accent" disabled={!canPay || busy} onClick={() => startPayment()}>
                    {busy && <Spinner />}
                    Continue to card payment
                  </Button>
                )}
              </m.div>
            </AnimatePresence>
          </section>
        )}
        {booking.cancellation && <RefundSummary cancellation={booking.cancellation} />}
        {!payable && !expired && !paymentId && !booking.cancellation && (
          paid ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-status-confirmed">
                This booking is already paid and confirmed.
              </p>
              <Button asChild variant="outline">
                <Link
                  href={`/bookings/${
                    bookingType === 'flight' ? 'flights' : 'hotels'
                  }/${encodeURIComponent(bookingId)}`}
                >
                  View booking
                </Link>
              </Button>
            </div>
          ) : booking.status === 'cancelled' ? (
            <p>This booking was cancelled. No payment is due.</p>
          ) : (
            <p>This booking does not require a payment.</p>
          )
        )}
      </div>
      <aside className="order-1 min-w-0 lg:order-2 lg:sticky lg:top-24">
        <BookingSummary booking={booking} seconds={serverExpired ? 0 : seconds} />
      </aside>
    </div>
  );
}
