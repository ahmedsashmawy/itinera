'use client';

import * as React from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import {
  ArrowLeft as ArrowLeftIcon,
  LockKeyhole as LockKeyIcon,
  CircleAlert as WarningCircleIcon,
} from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { PLATFORM_CURRENCY } from '@/lib/format/money';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AnimatedMoney } from '@/components/shared/motion-primitives';
import { PageLoading } from '@/components/shared/page-loading';
import { useAuth } from '@/lib/auth/auth-context';
import { ResendVerificationButton } from '@/features/auth/resend-verification-button';
import { localCalendarDate } from '@/features/flight-search/calendar';
import { resultsHref, type BookInput } from '@/features/flight-search/params';
import { BookingSummary } from './booking-summary';
import { FlightReviewCard } from './flight-review-card';
import { HoldCountdownBanner } from './hold-countdown-banner';
import { PassengerForm } from './passenger-form';
import { estimateFareTotalMinor } from './pricing';
import type { CompletedBooking, FlightDetail, HoldResult, PassengerCounts } from './types';

type Phase = 'review' | 'passengers' | 'summary';

const STEPS: Array<{ id: Phase; label: string }> = [
  { id: 'review', label: 'Review & hold' },
  { id: 'passengers', label: 'Passengers' },
  { id: 'summary', label: 'Summary' },
];

interface HoldFailure {
  message: string;
  verify: boolean;
  recover: boolean;
}

function pickCabinId(flight: FlightDetail, preferredId: string, seats: number): string {
  const preferred = flight.cabins.find((cabin) => cabin.id === preferredId);
  if (preferred && preferred.available >= seats) return preferred.id;
  const fits = flight.cabins.find((cabin) => cabin.available >= seats);
  if (fits) return fits.id;
  return preferred?.id ?? flight.cabins[0]?.id ?? '';
}

function describeHoldFailure(cause: unknown): HoldFailure {
  if (cause instanceof ApiRequestError) {
    switch (cause.code) {
      case 'EMAIL_NOT_VERIFIED':
        return {
          message: 'Verify your email address before you hold seats.',
          verify: true,
          recover: false,
        };
      case 'INSUFFICIENT_SEATS':
        return {
          message: 'Those seats were taken while you were choosing. Pick another cabin or flight.',
          verify: false,
          recover: true,
        };
      case 'PROVIDER_DEACTIVATED':
        return {
          message: 'That airline is no longer taking bookings. Choose another flight.',
          verify: false,
          recover: true,
        };
      case 'FLIGHT_NOT_BOOKABLE':
        return {
          message: 'That flight is no longer bookable. Choose another flight.',
          verify: false,
          recover: true,
        };
      case 'VERSION_CONFLICT':
        return {
          message: 'That flight changed while you were booking. Search again for the latest schedule.',
          verify: false,
          recover: true,
        };
      case 'NOT_FOUND':
        return {
          message: 'That flight could not be found. Search again.',
          verify: false,
          recover: true,
        };
      default:
        return { message: cause.message, verify: false, recover: false };
    }
  }
  return {
    message: cause instanceof Error ? cause.message : 'Something went wrong. Please try again.',
    verify: false,
    recover: false,
  };
}

export interface FlightBookWizardProps {
  outbound: FlightDetail;
  returnFlight: FlightDetail | null;
  input: BookInput;
  className?: string;
}

/**
 * `FLT-22`, `FLT-19`, `FLT-21` — the two-step hold and complete flow.
 *
 * Step 1 takes the atomic 10-minute hold; step 2 collects passengers and extra
 * baggage against that hold; step 3 is the pre-payment summary. Every failure
 * either maps to a field, asks for verification, or offers a route back to the
 * search with the traveler's criteria preserved.
 */
export function FlightBookWizard({
  outbound,
  returnFlight,
  input,
  className,
}: FlightBookWizardProps) {
  const { user, isLoading, redirectToLogin } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const counts = React.useMemo<PassengerCounts>(
    () => ({ adults: input.adults, children: input.children, infants: input.infants }),
    [input.adults, input.children, input.infants],
  );
  const seatsNeeded = input.adults + input.children;

  const [phase, setPhase] = React.useState<Phase>('review');
  const [outboundCabinId, setOutboundCabinId] = React.useState(() =>
    pickCabinId(outbound, input.outboundCabinId, seatsNeeded),
  );
  const [returnCabinId, setReturnCabinId] = React.useState(() =>
    returnFlight ? pickCabinId(returnFlight, input.returnCabinId, seatsNeeded) : '',
  );
  const [hold, setHold] = React.useState<HoldResult | null>(null);
  const [completed, setCompleted] = React.useState<CompletedBooking | null>(null);
  const [holdError, setHoldError] = React.useState<HoldFailure | null>(null);
  const [holdExpired, setHoldExpired] = React.useState(false);
  const [isHolding, setIsHolding] = React.useState(false);

  const selfHref = React.useMemo(() => {
    const params = new URLSearchParams();
    params.set('outboundFlightId', input.outboundFlightId);
    params.set('outboundCabinId', input.outboundCabinId);
    if (input.returnFlightId && input.returnCabinId) {
      params.set('returnFlightId', input.returnFlightId);
      params.set('returnCabinId', input.returnCabinId);
    }
    params.set('adults', String(input.adults));
    params.set('children', String(input.children));
    params.set('infants', String(input.infants));
    if (input.returnTo) params.set('returnTo', input.returnTo);
    return `/flights/book?${params.toString()}`;
  }, [input]);

  React.useEffect(() => {
    if (!isLoading && !user) redirectToLogin(selfHref);
  }, [isLoading, user, redirectToLogin, selfHref]);

  const searchFallback = React.useMemo(
    () =>
      resultsHref({
        departureAirportId: outbound.departureAirportId,
        arrivalAirportId: outbound.arrivalAirportId,
        departureDate: localCalendarDate(outbound.departureUtc, outbound.departure.timeZone),
        returnDate: returnFlight
          ? localCalendarDate(returnFlight.departureUtc, returnFlight.departure.timeZone)
          : '',
        adults: input.adults,
        children: input.children,
        infants: input.infants,
        cabinClass: '',
        minPriceMinor: null,
        maxPriceMinor: null,
        sort: 'price',
        page: 1,
        returnPage: 1,
      }),
    [outbound, returnFlight, input.adults, input.children, input.infants],
  );
  const recoveryHref = input.returnTo ?? searchFallback;

  const outboundCabin = outbound.cabins.find((cabin) => cabin.id === outboundCabinId);
  const returnCabin = returnFlight?.cabins.find((cabin) => cabin.id === returnCabinId);
  const seatsFit =
    outboundCabin !== undefined &&
    outboundCabin.available >= seatsNeeded &&
    (!returnFlight || (returnCabin !== undefined && returnCabin.available >= seatsNeeded));

  const estimatedTotalMinor = React.useMemo(() => {
    if (!outboundCabin) return 0;
    const prices = [outboundCabin.priceMinor];
    if (returnFlight && returnCabin) prices.push(returnCabin.priceMinor);
    return estimateFareTotalMinor(prices, counts);
  }, [outboundCabin, returnCabin, returnFlight, counts]);

  const localDepartureDate = localCalendarDate(
    outbound.departureUtc,
    outbound.departure.timeZone,
  );

  const currentStep = STEPS.findIndex((step) => step.id === phase);

  const startHold = async () => {
    if (!seatsFit) return;
    setHoldError(null);
    setIsHolding(true);
    try {
      const segments = [
        { flightId: outbound.id, cabinId: outboundCabinId },
        ...(returnFlight && returnCabinId
          ? [{ flightId: returnFlight.id, cabinId: returnCabinId }]
          : []),
      ];
      const result = await apiFetch<HoldResult>('/api/flight-bookings/hold', {
        method: 'POST',
        body: JSON.stringify({ segments, passengerCounts: counts }),
      });
      setHold(result);
      setPhase('passengers');
    } catch (cause) {
      setHoldError(describeHoldFailure(cause));
    } finally {
      setIsHolding(false);
    }
  };

  if (isLoading) {
    return <PageLoading variant="editor" label="Checking your account…" />;
  }

  if (!user) {
    return <PageLoading variant="editor" label="Taking you to sign in…" />;
  }

  if (user.role !== 'user') {
    return (
      <div className={cn('mx-auto flex max-w-xl flex-col gap-4 px-4 py-12', className)}>
        <Alert variant="warning">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Traveler accounts only</AlertTitle>
          <AlertDescription>
            Flight bookings are made from a traveler account. This session is signed in as a{' '}
            {user.role}, so seat holds and payments are unavailable here.
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" className="w-fit">
          <Link href="/flights">Back to flight search</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('flex min-w-0 flex-col gap-6', className)}>
      <nav aria-label="Booking steps">
        <ol className="flex flex-wrap items-center gap-2 text-xs">
          {STEPS.map((step, index) => {
            const done = index < currentStep;
            const active = index === currentStep;
            return (
              <li
                key={step.id}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1',
                  active
                    ? 'border-primary bg-primary/10 font-semibold text-foreground'
                    : done
                      ? 'border-border bg-surface-subtle text-foreground'
                      : 'border-border text-muted-foreground',
                )}
              >
                <span className="font-mono tabular-nums">{index + 1}</span>
                {step.label}
              </li>
            );
          })}
        </ol>
      </nav>

      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={phase}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
          transition={{ duration: shouldReduceMotion ? 0.14 : 0.22, ease: [0.23, 1, 0.32, 1] }}
        >
          {phase === 'review' && (
            <div className="flex min-w-0 flex-col gap-5">
              <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                <FlightReviewCard
                  flight={outbound}
                  legLabel={returnFlight ? 'Outbound' : 'Flight'}
                  cabinId={outboundCabinId}
                  seatsNeeded={seatsNeeded}
                  onSelectCabin={setOutboundCabinId}
                  disabled={isHolding}
                  className="min-w-0"
                />
                {returnFlight && (
                  <FlightReviewCard
                    flight={returnFlight}
                    legLabel="Return"
                    cabinId={returnCabinId}
                    seatsNeeded={seatsNeeded}
                    onSelectCabin={setReturnCabinId}
                    disabled={isHolding}
                    className="min-w-0"
                  />
                )}
              </div>

              {!seatsFit && (
                <Alert variant="warning">
                  <WarningCircleIcon aria-hidden="true" />
                  <AlertTitle>Not enough seats in that cabin</AlertTitle>
                  <AlertDescription>
                    Choose a cabin with at least {seatsNeeded} seat
                    {seatsNeeded === 1 ? '' : 's'} for your party, or search another flight.
                  </AlertDescription>
                </Alert>
              )}

              {holdError && (
                <Alert variant="destructive">
                  <WarningCircleIcon aria-hidden="true" />
                  <AlertTitle>We could not hold the seats</AlertTitle>
                  <AlertDescription className="flex flex-col gap-3">
                    <span>{holdError.message}</span>
                    {holdError.verify && <ResendVerificationButton email={user.email} />}
                    {holdError.recover && (
                      <Button asChild variant="outline" size="sm" className="w-fit">
                        <Link href={recoveryHref}>Back to the results</Link>
                      </Button>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Estimated fare total</span>
                  <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                    <AnimatedMoney amountMinor={estimatedTotalMinor} currency={PLATFORM_CURRENCY} />
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Extra baggage is added with the passenger details.
                  </span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button asChild variant="ghost" className="w-full sm:w-auto">
                    <Link href={recoveryHref}>
                      <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
                      Change search
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="accent"
                    onClick={() => void startHold()}
                    disabled={!seatsFit || isHolding}
                    className="w-full sm:w-auto"
                  >
                    <LockKeyIcon aria-hidden="true" data-icon="inline-start" />
                    {isHolding ? 'Holding seats…' : 'Hold seats for 10 minutes'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {phase === 'passengers' && hold && (
            <div className="flex min-w-0 flex-col gap-5">
              <HoldCountdownBanner
                holdExpiresAt={hold.holdExpiresAt}
                totalMinor={hold.totalMinor}
                recoveryHref={recoveryHref}
                onExpired={() => setHoldExpired(true)}
              />
              {holdExpired && (
                <Alert variant="destructive">
                  <WarningCircleIcon aria-hidden="true" />
                  <AlertTitle>The hold expired</AlertTitle>
                  <AlertDescription className="flex flex-col gap-3">
                    <span>
                      The seats were released before the passengers were saved. Start a new search to
                      hold them again.
                    </span>
                    <Button asChild variant="outline" size="sm" className="w-fit">
                      <Link href={recoveryHref}>Search again</Link>
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
              <PassengerForm
                hold={hold}
                counts={hold.passengerCounts}
                localDepartureDate={localDepartureDate}
                email={user.email}
                expired={holdExpired}
                onCompleted={(booking) => {
                  setCompleted(booking);
                  setPhase('summary');
                }}
                onHoldExpired={() => setHoldExpired(true)}
              />
            </div>
          )}

          {phase === 'summary' && completed && (
            <div className="flex min-w-0 flex-col gap-5">
              <HoldCountdownBanner
                holdExpiresAt={completed.holdExpiresAt}
                totalMinor={completed.totalMinor}
                recoveryHref={recoveryHref}
                onExpired={() => setHoldExpired(true)}
              />
              {holdExpired && (
                <Alert variant="destructive">
                  <WarningCircleIcon aria-hidden="true" />
                  <AlertTitle>Payment window closed</AlertTitle>
                  <AlertDescription className="flex flex-col gap-3">
                    <span>
                      The hold ran out before payment. Start a new search to book these seats again.
                    </span>
                    <Button asChild variant="outline" size="sm" className="w-fit">
                      <Link href={recoveryHref}>Search again</Link>
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
              <BookingSummary booking={completed} expired={holdExpired} />
            </div>
          )}
        </m.div>
      </AnimatePresence>
    </div>
  );
}
