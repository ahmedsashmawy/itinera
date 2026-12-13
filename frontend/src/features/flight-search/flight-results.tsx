'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRightIcon, TicketIcon } from '@phosphor-icons/react';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { AnimatedMoney, StaggerItem, StaggerList } from '@/components/shared/motion-primitives';
import { addDaysIso, formatCalendarDate } from './calendar';
import { FlightOptionCard } from './flight-option-card';
import { cabinClassLabel } from './labels';
import { buildBookHref, buildSearchQuery, resultsHref } from './params';
import type {
  FlightSearchInput,
  FlightSearchMeta,
  SearchCabin,
  SearchFlight,
} from './types';

interface Selection {
  flightId: string;
  cabin: SearchCabin;
}

export interface FlightResultsProps {
  input: FlightSearchInput;
  outbound: SearchFlight[];
  outboundMeta: FlightSearchMeta;
  returnFlights?: SearchFlight[];
  returnMeta?: FlightSearchMeta;
  airports: Record<string, { name: string }>;
  className?: string;
}

function estimateTotalMinor(legPrices: number[], input: FlightSearchInput): number {
  const seats = input.adults + input.children;
  return legPrices.reduce(
    (total, price) =>
      total + seats * price + input.infants * Math.round((price * 10) / 100),
    0,
  );
}

/** F30: when no schedule exists, offer adjacent calendar dates as real links. */
function NearbyDates({
  date,
  input,
  field,
}: {
  date: string;
  input: FlightSearchInput;
  field: 'departureDate' | 'returnDate';
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">Nearby dates:</span>
      {[-2, -1, 1, 2].map((offset) => {
        const next = addDaysIso(date, offset);
        return (
          <Link
            key={next}
            href={resultsHref({ ...input, [field]: next, page: 1, returnPage: 1 })}
            className="inline-flex min-h-11 items-center rounded-md border border-border px-3 text-xs font-medium text-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-ring"
          >
            {formatCalendarDate(next)}
          </Link>
        );
      })}
    </div>
  );
}

/**
 * `FLT-11`, `FLT-12`: outbound and (for a round trip) return option lists with
 * one local selection, then the handoff into `/flights/book`.
 */
export function FlightResults({
  input,
  outbound,
  outboundMeta,
  returnFlights,
  returnMeta,
  airports,
  className,
}: FlightResultsProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [outboundSelection, setOutboundSelection] = React.useState<Selection | null>(null);
  const [returnSelection, setReturnSelection] = React.useState<Selection | null>(null);

  const isRoundTrip = Boolean(input.returnDate);
  const outboundFlight = outbound.find(
    (flight) => flight.flightId === outboundSelection?.flightId,
  );
  const returnFlight = returnFlights?.find(
    (flight) => flight.flightId === returnSelection?.flightId,
  );
  const canContinue = Boolean(
    outboundSelection && (!isRoundTrip || returnSelection),
  );

  const continueHref =
    outboundFlight && outboundSelection && (!isRoundTrip || (returnFlight && returnSelection))
      ? buildBookHref(
          {
            outbound: outboundFlight,
            outboundCabin: outboundSelection.cabin,
            returnFlight: returnFlight ?? undefined,
            returnCabin: returnSelection?.cabin,
          },
          input,
        )
      : null;

  const legPrices = [
    ...(outboundSelection ? [outboundSelection.cabin.priceMinor] : []),
    ...(isRoundTrip && returnSelection ? [returnSelection.cabin.priceMinor] : []),
  ];
  const estimatedTotal =
    legPrices.length === (isRoundTrip ? 2 : 1) ? estimateTotalMinor(legPrices, input) : null;

  const goToPage = (leg: 'outbound' | 'return', page: number) => {
    const next: FlightSearchInput =
      leg === 'outbound' ? { ...input, page } : { ...input, returnPage: page };
    startTransition(() => {
      router.push(`/flights?${buildSearchQuery(next).toString()}`);
    });
  };

  return (
    <div className={cn('flex min-w-0 flex-col gap-6', className)}>
      <section aria-labelledby="outbound-heading" className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="outbound-heading" className="font-display text-lg font-semibold tracking-tight text-foreground">
              Outbound
            </h2>
            <p className="text-xs text-muted-foreground">
              {formatCalendarDate(input.departureDate)} ·{' '}
              <span className="font-mono tabular-nums">
                {input.departureAirportId} → {input.arrivalAirportId}
              </span>{' '}
              · {outboundMeta.total} flight
              {outboundMeta.total === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {outbound.length === 0 ? (
          <div className="flex flex-col gap-3">
            <EmptyState
              title={
                outboundMeta.total === 0
                  ? 'No flights on this route on this date'
                  : 'No outbound flights with enough seats'
              }
              description={
                outboundMeta.total === 0
                  ? `There is no scheduled flight from ${input.departureAirportId} to ${input.arrivalAirportId} on ${formatCalendarDate(input.departureDate)}. Try a nearby date.`
                  : 'Scheduled flights exist, but none has enough seats for your party. Try another date, cabin or price range.'
              }
              actionLabel="Edit search"
              actionHref={resultsHref(input)}
              headingAs="h3"
            />
            {outboundMeta.total === 0 && (
              <NearbyDates date={input.departureDate} input={input} field="departureDate" />
            )}
          </div>
        ) : (
          <StaggerList className="flex min-w-0 flex-col gap-3">
            {outbound.map((flight) => (
              <StaggerItem key={flight.flightId}>
                <FlightOptionCard
                  flight={flight}
                  airports={airports}
                  legLabel="Outbound"
                  selectedCabinId={
                    outboundSelection?.flightId === flight.flightId
                      ? outboundSelection.cabin.cabinId
                      : null
                  }
                  onSelect={(cabin) =>
                    setOutboundSelection({ flightId: flight.flightId, cabin })
                  }
                  disabled={isPending}
                />
              </StaggerItem>
            ))}
          </StaggerList>
        )}

        <PaginationBar
          meta={outboundMeta}
          onPageChange={(page) => goToPage('outbound', page)}
          className="pt-0"
        />
      </section>

      {isRoundTrip && returnMeta && (
        <section aria-labelledby="return-heading" className="flex min-w-0 flex-col gap-3">
          <div>
            <h2 id="return-heading" className="font-display text-lg font-semibold tracking-tight text-foreground">
              Return
            </h2>
            <p className="text-xs text-muted-foreground">
              {formatCalendarDate(input.returnDate)} ·{' '}
              <span className="font-mono tabular-nums">
                {input.arrivalAirportId} → {input.departureAirportId}
              </span>{' '}
              · {returnMeta.total} flight
              {returnMeta.total === 1 ? '' : 's'}
            </p>
          </div>

          {!returnFlights || returnFlights.length === 0 ? (
            <div className="flex flex-col gap-3">
              <EmptyState
                title={
                  returnMeta?.total === 0
                    ? 'No return flights on this route on this date'
                    : 'No return flights with enough seats'
                }
                description={
                  returnMeta?.total === 0
                    ? `There is no scheduled return flight on ${formatCalendarDate(input.returnDate ?? '')}. Try a nearby date.`
                    : 'Scheduled return flights exist, but none has enough seats for your party. Try another return date.'
                }
                actionLabel="Edit search"
                actionHref={resultsHref(input)}
                headingAs="h3"
              />
              {returnMeta?.total === 0 && input.returnDate && (
                <NearbyDates date={input.returnDate} input={input} field="returnDate" />
              )}
            </div>
          ) : (
            <StaggerList className="flex min-w-0 flex-col gap-3">
              {returnFlights.map((flight) => (
                <StaggerItem key={flight.flightId}>
                  <FlightOptionCard
                    flight={flight}
                    airports={airports}
                    legLabel="Return"
                    selectedCabinId={
                      returnSelection?.flightId === flight.flightId
                        ? returnSelection.cabin.cabinId
                        : null
                    }
                    onSelect={(cabin) =>
                      setReturnSelection({ flightId: flight.flightId, cabin })
                    }
                    disabled={isPending}
                  />
                </StaggerItem>
              ))}
            </StaggerList>
          )}

          <PaginationBar
            meta={returnMeta}
            onPageChange={(page) => goToPage('return', page)}
            className="pt-0"
          />
        </section>
      )}

      <section
        aria-label="Your selection"
        className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)]"
      >
        <div className="flex items-center gap-2">
          <TicketIcon aria-hidden="true" weight="duotone" className="size-4 text-primary" />
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
            Your selection
          </h2>
        </div>

        {!outboundSelection ? (
          <p className="text-sm text-muted-foreground">
            Choose a cabin on an outbound flight{isRoundTrip ? ' and a return flight' : ''} to
            continue.
          </p>
        ) : (
          <dl className="grid gap-2 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">Outbound</dt>
              <dd className="min-w-0 text-right">
                <span className="font-medium text-foreground">
                  {outboundFlight?.airlineName} {outboundFlight?.flightNumber}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {cabinClassLabel(outboundSelection.cabin.cabinClass)} ·{' '}
                  {formatMoney(outboundSelection.cabin.priceMinor, PLATFORM_CURRENCY)} per adult
                </span>
              </dd>
            </div>
            {isRoundTrip && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">Return</dt>
                <dd className="min-w-0 text-right">
                  {returnSelection ? (
                    <>
                      <span className="font-medium text-foreground">
                        {returnFlight?.airlineName} {returnFlight?.flightNumber}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {cabinClassLabel(returnSelection.cabin.cabinClass)} ·{' '}
                        {formatMoney(returnSelection.cabin.priceMinor, PLATFORM_CURRENCY)} per adult
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">Not chosen yet</span>
                  )}
                </dd>
              </div>
            )}
          </dl>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground">Estimated total</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
              {estimatedTotal === null ? (
                '—'
              ) : (
                <AnimatedMoney amountMinor={estimatedTotal} currency={PLATFORM_CURRENCY} />
              )}
            </span>
            <span className="text-xs text-muted-foreground">
              Fare only · baggage added after seats are held
            </span>
          </div>
          {canContinue && continueHref ? (
            <Button asChild variant="accent" className="w-full sm:w-auto">
              <Link href={continueHref}>
                Continue to passengers
                <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
              </Link>
            </Button>
          ) : (
            <Button type="button" variant="accent" disabled className="w-full sm:w-auto">
              Continue to passengers
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
