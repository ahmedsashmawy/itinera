'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import type { Stripe } from '@stripe/stripe-js';
import {
  RotateCw as ArrowsClockwiseIcon,
  CircleCheck as CheckCircleIcon,
  Search as MagnifyingGlassIcon,
  CircleAlert as WarningCircleIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/pickers/date-picker';
import { AnimatedCountdown, AnimatedMoney } from '@/components/shared/motion-primitives';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { FlightTimelineMeta } from '@/features/flights/flight-timeline-meta';
import { getStripePromise } from '@/features/payments/stripe-client';
import { paymentAppearance } from '@/features/payments/stripe-payment-form';
import type {
  FlightSearchResponse,
  SearchCabin,
  SearchFlight,
} from '@/features/flight-search/types';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { useAuth } from '@/lib/auth/auth-context';
import { useTheme } from '@/lib/theme/theme-context';
import { cn } from '@/lib/utils';
import { cabinClassLabel, formatBookingTimestamp, refundStatusLabel } from './booking-format';
import {
  buildChangePayload,
  buildChangeSearchQuery,
  classifyChangeResult,
  estimateChangeFare,
  isStripeClientSecret,
  localDateIso,
  mapChangeError,
  pollPaymentStatus,
  type ChangeBooking,
  type ChangeFlightResult,
  type ChangeOutcome,
  type ChangeSelection,
} from './flight-change-logic';

type PaymentOutcome = Extract<ChangeOutcome, { kind: 'payment' }>;
type SettledOutcome = Extract<ChangeOutcome, { kind: 'same' | 'refund' }>;

function errorInfo(caught: unknown) {
  if (caught instanceof ApiRequestError) {
    return { status: caught.status, code: caught.code, message: caught.message };
  }
  return { message: caught instanceof Error ? caught.message : '' };
}

function subscribeEverySecond(onTick: () => void) {
  const timer = window.setInterval(onTick, 1000);
  return () => window.clearInterval(timer);
}
function subscribeNever() {
  return () => {};
}
const wholeSecondNow = () => Math.floor(Date.now() / 1000) * 1000;
const noServerClock = () => null;

/** Whole seconds left on the fare hold; null until the browser clock is live. */
function useFareHoldSeconds(expiresAt: string | undefined): number | null {
  const now = useSyncExternalStore(
    expiresAt ? subscribeEverySecond : subscribeNever,
    wholeSecondNow,
    noServerClock,
  );
  if (!expiresAt || now === null) return null;
  const expires = new Date(expiresAt).getTime();
  if (Number.isNaN(expires)) return null;
  return Math.max(0, Math.ceil((expires - now) / 1000));
}

function InlinePaymentForm({
  intent,
  onSucceeded,
  busyRef,
}: {
  intent: PaymentOutcome;
  onSucceeded: () => void;
  busyRef: { current: boolean };
}) {
  const { resolvedTheme } = useTheme();
  const [stripe, setStripe] = useState<Stripe | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getStripePromise().then(
      (client) => {
        if (active) setStripe(client);
      },
      () => {
        if (active) setStripe(null);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  if (!isStripeClientSecret(intent.clientSecret)) {
    return (
      <p role="alert" className="text-sm text-status-pending">
        Card payment is not available for this checkout. The fare hold is active; contact support
        to complete the change before it expires.
      </p>
    );
  }
  if (stripe === undefined) return <p role="status">Loading secure card form…</p>;
  if (stripe === null) {
    return (
      <p role="alert" className="text-sm text-status-danger">
        Card payments are unavailable. Reload the page to try again.
      </p>
    );
  }

  return (
    <Elements
      key={intent.clientSecret}
      stripe={stripe}
      options={{
        clientSecret: intent.clientSecret,
        appearance: paymentAppearance(resolvedTheme),
      }}
    >
      <FareDifferenceForm intent={intent} onSucceeded={onSucceeded} busyRef={busyRef} />
    </Elements>
  );
}

function FareDifferenceForm({
  intent,
  onSucceeded,
  busyRef,
}: {
  intent: PaymentOutcome;
  onSucceeded: () => void;
  busyRef: { current: boolean };
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements || !ready || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await stripe.confirmPayment({ elements, redirect: 'if_required' });
      if (result.error) {
        setError(result.error.message ?? 'The payment was declined. Try another card.');
        return;
      }
      const status = result.paymentIntent?.status;
      if (status !== 'succeeded' && status !== 'processing') {
        setError('The payment was not completed. Try again while the fare hold is active.');
        return;
      }
      // Stripe's browser result is not authoritative: the webhook settles the
      // booking, so poll the server before declaring success.
      const outcome = await pollPaymentStatus(intent.paymentId);
      if (outcome === 'succeeded') onSucceeded();
      else if (outcome === 'failed') setError('The payment failed. Try another card.');
      else
        setError(
          'Payment is still processing. Keep this page open and check the booking shortly.',
        );
    } catch {
      setError('Could not confirm the payment. Check the booking shortly.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={pay} aria-label="Fare difference payment" className="flex flex-col gap-3">
      <PaymentElement
        onReady={() => {
          setReady(true);
          setError('');
        }}
        onLoadError={() => {
          setReady(false);
          setError('The secure card form could not load. Reload the page to try again.');
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-status-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="accent" disabled={!ready || busy}>
        {busy ? 'Confirming payment…' : `Pay ${formatMoney(intent.deltaMinor, PLATFORM_CURRENCY)}`}
      </Button>
    </form>
  );
}

function LegOptions({
  flights,
  legLabel,
  cabinClass,
  selected,
  onSelect,
}: {
  flights: SearchFlight[];
  legLabel: string;
  cabinClass: string;
  selected: ChangeSelection | null;
  onSelect: (selection: ChangeSelection) => void;
}) {
  if (flights.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
        No {legLabel.toLowerCase()} flights match this date and cabin.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {flights.map((flight) => {
        const cabin = flight.cabins.find(
          (item: SearchCabin) => item.cabinClass === cabinClass && item.available > 0,
        );
        if (!cabin) return null;
        const active = selected?.flightId === flight.flightId;
        return (
          <li key={flight.flightId}>
            <label
              className={cn(
                'block cursor-pointer rounded-xl border bg-card p-4 shadow-[var(--shadow-card)] transition-colors',
                'focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
                active ? 'border-primary ring-1 ring-primary/40' : 'border-border hover:border-primary/40',
              )}
            >
              <input
                type="radio"
                name={`change-${legLabel.toLowerCase()}`}
                className="sr-only"
                checked={active}
                onChange={() =>
                  onSelect({
                    flightId: flight.flightId,
                    cabinId: cabin.cabinId,
                    priceMinor: cabin.priceMinor,
                  })
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{legLabel}</Badge>
                  <span className="font-display text-sm font-semibold text-foreground">
                    {flight.airlineName}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {flight.flightNumber}
                  </span>
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  {formatMoney(cabin.priceMinor, PLATFORM_CURRENCY)}
                </span>
              </div>
              <FlightTimelineMeta
                departureAirportId={flight.departureAirportId}
                arrivalAirportId={flight.arrivalAirportId}
                departureUtc={flight.departureUtc}
                arrivalUtc={flight.arrivalUtc}
                departureTimeZone={flight.timeZone}
                arrivalTimeZone={flight.arrivalTimeZone}
                durationMin={flight.durationMin}
              />
              <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">
                {cabinClassLabel(cabin.cabinClass)} · {cabin.available} seat
                {cabin.available === 1 ? '' : 's'} left
              </p>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * FLT-27: a client island mounted only on Confirmed bookings. The route,
 * cabin class and passenger composition come from the server-rendered booking
 * and never become editable in the drawer.
 */
export function FlightChangeDrawer({
  booking,
  disabled = false,
  reason = '',
}: {
  booking: ChangeBooking;
  disabled?: boolean;
  reason?: string;
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const first = booking.segments[0];
  const roundTrip = booking.type === 'round_trip';

  const [open, setOpen] = useState(false);
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [departureDate, setDepartureDate] = useState(() =>
    localDateIso(first?.departureUtc ?? new Date().toISOString(), first?.departureTimeZone ?? 'UTC'),
  );
  const [returnDate, setReturnDate] = useState(() => {
    const second = booking.segments[1];
    return roundTrip && second?.departureUtc
      ? localDateIso(second.departureUtc, second.departureTimeZone ?? 'UTC')
      : '';
  });
  const paymentBusyRef = useRef(false);
  const [results, setResults] = useState<FlightSearchResponse | null>(null);
  const [outbound, setOutbound] = useState<ChangeSelection | null>(null);
  const [inbound, setInbound] = useState<ChangeSelection | null>(null);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [intent, setIntent] = useState<PaymentOutcome | null>(null);
  const [settled, setSettled] = useState<SettledOutcome | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const fareHoldSeconds = useFareHoldSeconds(intent?.expiresAt);

  const selections = [outbound, ...(roundTrip ? [inbound] : [])].filter(
    (item): item is ChangeSelection => item !== null,
  );
  const expected = roundTrip ? 2 : 1;
  const canSubmit = selections.length === expected && !submitting && !intent && !settled;
  const fare = selections.length === expected ? estimateChangeFare(selections, booking.passengerCounts, booking.totalMinor) : null;

  async function search() {
    setSearching(true);
    setError('');
    setResults(null);
    setOutbound(null);
    setInbound(null);
    setIntent(null);
    setSettled(null);
    try {
      const query = buildChangeSearchQuery(booking, departureDate, returnDate || undefined);
      const found = await apiFetch<FlightSearchResponse>(`/api/flights/search?${query}`);
      setResults(found);
      if (found.data.length === 0) {
        setError('No replacement flights match that date, route and cabin. Try another date.');
      }
    } catch (caught) {
      const info = errorInfo(caught);
      if (info.status === 401) redirectToLogin();
      else setError(mapChangeError(info).message);
    } finally {
      setSearching(false);
    }
  }

  async function submitChange() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = buildChangePayload(selections, booking.type);
      const result = await apiFetch<ChangeFlightResult>(
        `/api/flight-bookings/${encodeURIComponent(booking.bookingId)}/change-flight`,
        { method: 'PATCH', body: JSON.stringify(payload) },
      );
      const outcome = classifyChangeResult(result);
      if (outcome.kind === 'same') {
        toast.success('Flight changed with no fare difference.');
        setSettled(outcome);
        router.refresh();
      } else if (outcome.kind === 'refund') {
        toast.success(
          `Flight changed. New total ${formatMoney(outcome.totalMinor, PLATFORM_CURRENCY)}${
            outcome.refundStatus ? ` · ${refundStatusLabel(outcome.refundStatus)}` : ''
          }.`,
        );
        setSettled(outcome);
        router.refresh();
      } else if (outcome.kind === 'payment') {
        setIntent(outcome);
      } else {
        setError('The change response was unexpected. Refresh the booking and try again.');
      }
    } catch (caught) {
      const info = errorInfo(caught);
      const mapped = mapChangeError(info);
      if (mapped.login) {
        redirectToLogin();
        return;
      }
      setError(mapped.message);
      if (mapped.refresh) router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  function paymentSucceeded() {
    setIntent(null);
    setOpen(false);
    toast.success('Fare difference paid. Your new flight is confirmed.');
    router.refresh();
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (submitting || paymentBusyRef.current) return;
        // Closing an unpaid fare difference should reveal the server-rendered
        // changePending banner instead of trapping the traveller in the sheet.
        if (!next && intent) router.refresh();
        setOpen(next);
      }}
    >
      <div className="flex flex-col gap-1">
        <SheetTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || Boolean(reason)}
            aria-haspopup="dialog"
          >
            <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
            Change flight
          </Button>
        </SheetTrigger>
        {reason && (
          <p className="max-w-[220px] text-xs leading-snug text-muted-foreground">{reason}</p>
        )}
      </div>
      <SheetContent className="w-full max-w-xl gap-4 overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle className="font-display text-xl">Change flight</SheetTitle>
          <SheetDescription>
            Same route and {cabinClassLabel(first?.cabinClass)} cabin. Choose new dates, then a
            replacement {roundTrip ? 'outbound and return flight' : 'flight'}.
          </SheetDescription>
        </SheetHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <DatePicker
            label="New departure date"
            value={departureDate}
            minDate={todayIso}
            onChange={(value) => setDepartureDate(value ?? '')}
          />
          {roundTrip && (
            <DatePicker
              label="New return date"
              value={returnDate}
              minDate={departureDate}
              onChange={(value) => setReturnDate(value ?? '')}
            />
          )}
        </div>

        <Button
          type="button"
          onClick={search}
          disabled={searching || !departureDate || (roundTrip && !returnDate)}
        >
          <MagnifyingGlassIcon data-icon="inline-start" aria-hidden="true" />
          {searching ? 'Searching…' : 'Find replacement flights'}
        </Button>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger"
          >
            {error}
          </p>
        )}

        {results && (
          <div className="flex flex-col gap-5">
            <section aria-label="Outbound options" className="flex flex-col gap-2">
              <h3 className="font-display text-base font-semibold text-foreground">Outbound</h3>
              <LegOptions
                flights={results.data}
                legLabel="Outbound"
                cabinClass={first?.cabinClass ?? ''}
                selected={outbound}
                onSelect={setOutbound}
              />
            </section>

            {roundTrip && (
              <section aria-label="Return options" className="flex flex-col gap-2">
                <h3 className="font-display text-base font-semibold text-foreground">Return</h3>
                <LegOptions
                  flights={results.returnData ?? []}
                  legLabel="Return"
                  cabinClass={first?.cabinClass ?? ''}
                  selected={inbound}
                  onSelect={setInbound}
                />
              </section>
            )}

            <AnimatePresence initial={false}>
              {fare && (
                <m.div
                  key="fare"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: shouldReduceMotion ? 0.14 : 0.22, ease: [0.23, 1, 0.32, 1] }}
                  className="rounded-xl border border-border bg-surface-subtle/60 p-4 text-sm"
                >
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-muted-foreground">Estimated new total</span>
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      <AnimatedMoney
                        amountMinor={fare.estimatedTotalMinor}
                        currency={PLATFORM_CURRENCY}
                      />
                    </span>
                  </p>
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-muted-foreground">Fare difference</span>
                    <span
                      className={cn(
                        'font-mono font-semibold tabular-nums',
                        fare.deltaMinor > 0 ? 'text-status-pending' : 'text-status-confirmed',
                      )}
                    >
                      {fare.deltaMinor > 0 ? '+' : ''}
                      <AnimatedMoney amountMinor={fare.deltaMinor} currency={PLATFORM_CURRENCY} />
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Current total {formatMoney(booking.totalMinor, PLATFORM_CURRENCY)}. The final amount is
                    calculated by the booking service when you submit.
                  </p>
                </m.div>
              )}
            </AnimatePresence>

            {!intent && !settled && (
              <Button type="button" variant="accent" onClick={submitChange} disabled={!canSubmit}>
                {submitting ? 'Changing flight…' : 'Confirm flight change'}
              </Button>
            )}

            <AnimatePresence initial={false}>
              {settled && (
                <m.div
                  key="settled"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: shouldReduceMotion ? 0.14 : 0.22, ease: [0.23, 1, 0.32, 1] }}
                  className="flex flex-col gap-2 rounded-xl border border-status-confirmed-border bg-status-confirmed-bg p-4 text-sm"
                >
                  <p className="flex items-center gap-2 font-semibold text-status-confirmed">
                    <CheckCircleIcon aria-hidden="true" className="size-4" />
                    Flight changed
                  </p>
                  <p>New total {formatMoney(settled.totalMinor, PLATFORM_CURRENCY)}.</p>
                  {settled.kind === 'refund' && settled.refundId && (
                    <p>
                      {refundStatusLabel(settled.refundStatus)} · reference{' '}
                      <span className="font-mono text-xs">{settled.refundId}</span>
                    </p>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                    Done
                  </Button>
                </m.div>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {intent && (
                <m.section
                  key="intent"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: shouldReduceMotion ? 0.14 : 0.22, ease: [0.23, 1, 0.32, 1] }}
                  aria-label="Fare difference payment"
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <WarningCircleIcon aria-hidden="true" className="size-4 text-status-pending" />
                    Pay the fare difference to confirm
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatMoney(intent.deltaMinor, PLATFORM_CURRENCY)} due · new total{' '}
                    {formatMoney(intent.newTotalMinor ?? booking.totalMinor, PLATFORM_CURRENCY)}. Seats are held{' '}
                    {fareHoldSeconds === null ? (
                      <>
                        until <time dateTime={intent.expiresAt}>{formatBookingTimestamp(intent.expiresAt)}</time>.
                      </>
                    ) : (
                      <>
                        for{' '}
                        <span
                          role="timer"
                          aria-label={`until ${formatBookingTimestamp(intent.expiresAt)}`}
                          className="font-semibold text-status-pending"
                        >
                          <AnimatedCountdown secondsRemaining={fareHoldSeconds} />
                        </span>
                        .
                      </>
                    )}
                  </p>
                  <InlinePaymentForm
                    intent={intent}
                    onSucceeded={paymentSucceeded}
                    busyRef={paymentBusyRef}
                  />
                </m.section>
              )}
            </AnimatePresence>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
