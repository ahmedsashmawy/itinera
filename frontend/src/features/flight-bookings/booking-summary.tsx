'use client';

import Link from 'next/link';
import { ArrowRight as ArrowRightIcon, Ticket as TicketIcon } from 'lucide-react';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FlightTimeline } from '@/features/flight-search/flight-timeline';
import { cabinClassLabel, PASSENGER_TYPE_LABELS } from '@/features/flight-search/labels';
import { AnimatedMoney } from '@/components/shared/motion-primitives';
import { fareMinorFor } from './pricing';
import type { CompletedBooking } from './types';

export interface BookingSummaryProps {
  booking: CompletedBooking;
  /** The hold ran out, so payment cannot start from this summary. */
  expired?: boolean;
  className?: string;
}

/**
 * `FLT-21`: the pre-payment summary — flight, passengers, baggage and total —
 * shown once the backend has stored the passengers and priced the booking.
 */
export function BookingSummary({ booking, expired = false, className }: BookingSummaryProps) {
  const legLabel = booking.segments.length > 1 ? 'Outbound' : 'Flight';
  const returnLabel = 'Return';

  return (
    <section
      aria-labelledby="booking-summary-heading"
      className={cn('flex min-w-0 flex-col gap-5', className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="booking-summary-heading"
            className="font-display text-xl font-semibold text-foreground"
          >
            Review your booking
          </h2>
          <p className="text-xs text-muted-foreground">
            {booking.passengerCounts.adults} adult
            {booking.passengerCounts.adults === 1 ? '' : 's'}
            {booking.passengerCounts.children > 0 &&
              ` · ${booking.passengerCounts.children} child${booking.passengerCounts.children === 1 ? '' : 'ren'}`}
            {booking.passengerCounts.infants > 0 &&
              ` · ${booking.passengerCounts.infants} infant${booking.passengerCounts.infants === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {booking.reference && (
            <Badge variant="outline" className="font-mono">
              {booking.reference}
            </Badge>
          )}
          <Badge variant="secondary">{booking.status.replaceAll('_', ' ')}</Badge>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        {booking.segments.map((segment, index) => (
          <article
            key={`${segment.flightId}-${segment.cabinId}`}
            className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">
                {index === 0 ? legLabel : returnLabel}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {segment.flightNumber ?? segment.flightId}
                {segment.airlineName ? ` · ${segment.airlineName}` : ''}
              </span>
            </div>
            <FlightTimeline
              departureUtc={segment.departureUtc}
              arrivalUtc={segment.arrivalUtc}
              departureAirportId={segment.departureAirportId ?? '—'}
              arrivalAirportId={segment.arrivalAirportId ?? '—'}
              departureTimeZone={segment.departureTimeZone}
              arrivalTimeZone={segment.arrivalTimeZone}
              durationMin={segment.durationMin ?? 0}
            />
            <p className="text-xs text-muted-foreground">
              {cabinClassLabel(segment.cabinClass)} · {segment.baggage.freeBags} free bag
              {segment.baggage.freeBags === 1 ? '' : 's'} up to {segment.baggage.maxBagKg} kg ·{' '}
              {formatMoney(segment.priceMinor, PLATFORM_CURRENCY)} per adult
            </p>
          </article>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
        <h3 className="border-b border-border px-4 py-3 font-display text-base font-semibold text-foreground">
          Passengers
        </h3>
        <ul className="divide-y divide-border">
          {booking.passengers.map((passenger, index) => {
            const fareMinor = booking.segments.reduce(
              (total, segment) => total + fareMinorFor(segment.priceMinor, passenger.passengerType),
              0,
            );
            return (
              <li
                key={`${passenger.name}-${index}`}
                className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{passenger.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {PASSENGER_TYPE_LABELS[passenger.passengerType]} · {passenger.passportNo}
                    {passenger.extraBags.length > 0 &&
                      ` · ${passenger.extraBags.length} extra bag${passenger.extraBags.length === 1 ? '' : 's'} (${passenger.extraBags
                        .map((bag) => `${bag.weightKg} kg`)
                        .join(', ')})`}
                    {passenger.feeMinor > 0 && ` · ${formatMoney(passenger.feeMinor, PLATFORM_CURRENCY)} baggage`}
                    {passenger.seatNo ? ` · seat ${passenger.seatNo}` : ''}
                  </p>
                </div>
                <span className="font-mono text-sm tabular-nums text-foreground">
                  {formatMoney(fareMinor + passenger.feeMinor, PLATFORM_CURRENCY)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">Total to pay</span>
          <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
            <AnimatedMoney amountMinor={booking.totalMinor} currency={PLATFORM_CURRENCY} />
          </span>
          <span className="text-xs text-muted-foreground">
            Fare plus extra baggage. Taxes are included in the cabin fare.
          </span>
        </div>
        {expired ? (
          <div className="flex flex-col gap-1.5 sm:items-end">
            <Button type="button" variant="accent" disabled className="w-full sm:w-auto">
              <TicketIcon aria-hidden="true" data-icon="inline-start" />
              Payment window closed
            </Button>
            <span className="text-xs text-status-danger">
              The hold expired before payment. Search again to book these seats.
            </span>
          </div>
        ) : (
          <Button asChild variant="accent" className="w-full sm:w-auto">
            <Link href={`/checkout/flight/${booking.bookingId}`}>
              <TicketIcon aria-hidden="true" data-icon="inline-start" />
              Continue to payment
              <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
            </Link>
          </Button>
        )}
      </div>
    </section>
  );
}
