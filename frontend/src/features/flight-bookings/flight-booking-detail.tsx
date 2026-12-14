'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft as ArrowLeftIcon,
  ArrowRight as ArrowRightIcon,
  CircleCheck as CheckCircleIcon,
  Timer as ClockCountdownIcon,
  ReceiptText as ReceiptIcon,
  Ticket as TicketIcon,
  CircleAlert as WarningCircleIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BookingQrCode } from '@/components/shared/booking-qr-code';
import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { CopyButton } from '@/components/shared/copy-button';
import { AnimatedCountdown, AnimatedMoney } from '@/components/shared/motion-primitives';
import { PrintButton } from '@/components/shared/print-button';
import { Separator } from '@/components/ui/separator';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import {
  bookingTypeLabel,
  cabinClassLabel,
  extraBagsLabel,
  formatBookingInstant,
  formatBookingTimestamp,
  passengerTypeLabel,
  refundStatusLabelFor,
  routeLabel,
} from './booking-format';
import { CancelBookingDialog } from './cancel-booking-dialog';
import { ETicketButton } from './e-ticket-button';
import { FlightChangeDrawer } from './flight-change-drawer';
import { changeBlockReasonFor } from './flight-change-logic';
import { FlightSegmentTimeline } from './flight-segment-timeline';
import type { FlightBookingDetail } from './my-bookings-types';
import { SeatMapSlot } from './seat-map-slot';

function subscribeEverySecond(onTick: () => void) {
  const timer = window.setInterval(onTick, 1000);
  return () => window.clearInterval(timer);
}
function subscribeNever() {
  return () => {};
}
const wholeSecondNow = () => Math.floor(Date.now() / 1000) * 1000;
const noServerClock = () => null;

/** Current time to the second while active, `null` through SSR and hydration. */
function useSecondClock(active: boolean): number | null {
  return React.useSyncExternalStore(
    active ? subscribeEverySecond : subscribeNever,
    wholeSecondNow,
    noServerClock,
  );
}

function holdSecondsLeft(holdExpiresAt: string | undefined, now: number): number {
  if (!holdExpiresAt) return 0;
  const expires = new Date(holdExpiresAt).getTime();
  if (Number.isNaN(expires)) return 0;
  return Math.max(0, Math.ceil((expires - now) / 1000));
}

function refundTone(status?: string): 'confirmed' | 'pending' | 'destructive' | 'outline' {
  if (status === 'refunded') return 'confirmed';
  if (status === 'pending') return 'pending';
  if (status === 'failed') return 'destructive';
  return 'outline';
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-xl font-semibold text-foreground">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * FLT-25 / FLT-23 / FLT-26: the owner's booking detail. A client island so the
 * hold countdown can tick without ever rendering a server clock; the itinerary,
 * passengers and refund record still come straight from the server booking.
 */
export function FlightBookingDetailView({ booking }: { booking: FlightBookingDetail }) {
  const first = booking.segments[0];
  // A round trip's last arrival is the origin again; the headline is the route
  // the traveller chose, not the return leg's landing airport.
  const routeTitle =
    booking.type === 'round_trip'
      ? `${first?.departureAirportId ?? '—'} ⇄ ${first?.arrivalAirportId ?? '—'}`
      : routeLabel(first?.departureAirportId, first?.arrivalAirportId);
  const canDownloadTicket =
    Boolean(booking.reference) && (booking.status === 'confirmed' || booking.status === 'completed');
  const canCancel = booking.status === 'confirmed';
  const changeBlockedReason = changeBlockReasonFor(booking);
  const isPendingPayment = booking.status === 'pending_payment';
  const counts = booking.passengerCounts;
  const passengerTotal =
    booking.passengers.length || counts.adults + counts.children + counts.infants;
  const bookingDetailRef = React.useRef<HTMLDivElement>(null);
  const now = useSecondClock(isPendingPayment);
  const holdSeconds = now === null ? null : holdSecondsLeft(booking.holdExpiresAt, now);
  const holdExpiryLabel = formatBookingTimestamp(booking.holdExpiresAt, first?.departureTimeZone);

  return (
    <div
      ref={bookingDetailRef}
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
    >
      <div className="flex flex-col gap-4 border-b border-border pb-5">
        <Button asChild variant="ghost" size="sm" className="-ml-2 self-start">
          <Link href="/bookings">
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Back to bookings
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <BookingStatusBadge status={booking.status} />
              <Badge variant="outline">{bookingTypeLabel(booking.type)}</Badge>
              <Badge variant="secondary">
                {passengerTotal} {passengerTotal === 1 ? 'traveler' : 'travelers'}
              </Badge>
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {routeTitle}
            </h1>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              {first && (
                <>
                  <span>{first.airlineName ?? 'Airline'}</span>
                  {first.flightNumber && (
                    <span className="font-mono tabular-nums">{first.flightNumber}</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    {formatBookingInstant(first.departureUtc, first.departureTimeZone, 'date')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{cabinClassLabel(first.cabinClass)}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {canDownloadTicket && (
              <ETicketButton bookingId={booking.bookingId} reference={booking.reference} />
            )}
            {booking.status === 'confirmed' && (
              <FlightChangeDrawer
                booking={booking}
                disabled={Boolean(changeBlockedReason)}
                reason={changeBlockedReason}
              />
            )}
            {canCancel && (
              <CancelBookingDialog
                bookingId={booking.bookingId}
                reference={booking.reference}
                totalMinor={booking.totalMinor}
              />
            )}
            {isPendingPayment && (
              <Button asChild>
                <Link href={`/checkout/flight/${encodeURIComponent(booking.bookingId)}`}>
                  Complete payment
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {isPendingPayment && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-status-pending-border bg-status-pending-bg px-4 py-3 text-sm text-status-pending">
          <ClockCountdownIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>
            Your seats are held{' '}
            {holdSeconds === null ? (
              <>
                until{' '}
                <time className="font-semibold" dateTime={booking.holdExpiresAt}>
                  {holdExpiryLabel}
                </time>
              </>
            ) : (
              <>
                for{' '}
                <span role="timer" aria-label={`until ${holdExpiryLabel}`} className="font-semibold">
                  <AnimatedCountdown secondsRemaining={holdSeconds} />
                </span>
              </>
            )}
            . Pay before then or the booking expires and the seats are released.
          </span>
        </div>
      )}

      {booking.changePending && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-status-pending-border bg-status-pending-bg px-4 py-3 text-sm text-status-pending">
          <WarningCircleIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>
            A flight change is awaiting payment until{' '}
            {formatBookingTimestamp(booking.changePending.expiresAt)}
            {typeof booking.changePending.newTotalMinor === 'number' && (
              <> · new total {formatMoney(booking.changePending.newTotalMinor, PLATFORM_CURRENCY)}</>
            )}
            .
          </span>
        </div>
      )}

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-7 lg:col-span-8">
          <Section
            title="Itinerary"
            description="Every clock is shown in the airport's own IANA time zone."
          >
            <FlightSegmentTimeline segments={booking.segments} />
          </Section>

          <Section title="Passengers" description="Names, identity and baggage as added at booking.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date of birth</TableHead>
                  <TableHead>Passport / ID</TableHead>
                  <TableHead>Extra bags</TableHead>
                  <TableHead>Seat</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {booking.passengers.map((passenger, index) => {
                  // `seatNo` is the outbound seat; round trips keep the return
                  // seat in `seatAssignments` keyed by cabin id (FLT-28).
                  const assignedSeats = [
                    ...(passenger.seatNo ? [passenger.seatNo] : []),
                    ...Object.values(passenger.seatAssignments ?? {}).filter(Boolean),
                  ];
                  const seats = [...new Set(assignedSeats)].join(', ') || '—';
                  return (
                    <TableRow key={`${passenger.name}-${index}`}>
                      <TableCell className="font-medium text-foreground">{passenger.name}</TableCell>
                      <TableCell>{passengerTypeLabel(passenger.passengerType)}</TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums">
                        {passenger.dob}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs">
                        {passenger.passportNo}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {extraBagsLabel(passenger.extraBags)}
                        {passenger.feeMinor > 0 && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({formatMoney(passenger.feeMinor, PLATFORM_CURRENCY)})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{seats}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Section>

          <Section title="Baggage allowance">
            <ul className="flex flex-col gap-2">
              {booking.segments.map((segment, index) => (
                <li
                  key={`baggage-${segment.flightId}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
                >
                  <span className="font-medium text-foreground">
                    {segment.flightNumber ?? `Segment ${index + 1}`} ·{' '}
                    {cabinClassLabel(segment.cabinClass)}
                  </span>
                  <span className="text-muted-foreground">
                    {segment.baggage.freeBags} free {segment.baggage.freeBags === 1 ? 'bag' : 'bags'}{' '}
                    up to {segment.baggage.maxBagKg} kg · up to {segment.baggage.maxExtraBags} extra at{' '}
                    {formatMoney(segment.baggage.extraBagPriceMinor, PLATFORM_CURRENCY)} each
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          {booking.cancellation && (
            <Section title="Cancellation & refund">
              <div className="rounded-xl border border-status-danger-border bg-status-danger-bg/50 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <CheckCircleIcon aria-hidden="true" className="size-4 text-status-danger" />
                    Cancelled {formatBookingTimestamp(booking.cancellation.at)}
                  </p>
                  <Badge variant={refundTone(booking.cancellation.refundStatus)}>
                    {refundStatusLabelFor(
                      booking.cancellation.refundMinor ?? 0,
                      booking.cancellation.refundStatus,
                    )}
                  </Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-status-danger-border/60 pt-3 text-sm">
                  <dt className="text-muted-foreground">Refund tier</dt>
                  <dd className="text-right tabular-nums text-foreground">
                    {Math.round(booking.cancellation.refundPercent)}%
                  </dd>
                  <dt className="text-muted-foreground">Refund</dt>
                  <dd className="text-right font-mono font-semibold tabular-nums text-foreground">
                    {formatMoney(booking.cancellation.refundMinor ?? 0, PLATFORM_CURRENCY)}
                  </dd>
                  <dt className="text-muted-foreground">Cancellation fee</dt>
                  <dd className="text-right font-mono tabular-nums text-foreground">
                    {formatMoney(booking.cancellation.feeMinor, PLATFORM_CURRENCY)}
                  </dd>
                </dl>
              </div>
            </Section>
          )}

          {booking.changeHistory && booking.changeHistory.length > 0 && (
            <Section title="Flight change history">
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
                {booking.changeHistory.map((entry, index) => (
                  <li
                    key={`${entry.at}-${index}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <span className="text-muted-foreground">
                      {formatBookingTimestamp(entry.at)}
                    </span>
                    <span className="text-foreground">
                      {entry.segments.length}{' '}
                      {entry.segments.length === 1 ? 'segment changed' : 'segments changed'}
                    </span>
                    <span
                      className={
                        entry.deltaMinor < 0
                          ? 'font-mono tabular-nums text-status-confirmed'
                          : 'font-mono tabular-nums text-foreground'
                      }
                    >
                      {entry.deltaMinor < 0
                        ? `Refund ${formatMoney(Math.abs(entry.deltaMinor), PLATFORM_CURRENCY)}`
                        : entry.deltaMinor > 0
                          ? `Paid ${formatMoney(entry.deltaMinor, PLATFORM_CURRENCY)}`
                          : 'No fare change'}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-5 lg:col-span-4 lg:sticky lg:top-24">
          <Card
            className={
              booking.status === 'confirmed' || booking.status === 'completed'
                ? 'animate-itinera-in'
                : undefined
            }
          >
            <CardHeader className="p-5 pb-2">
              <CardTitle as="h2" className="flex items-center gap-2 text-base">
                <TicketIcon aria-hidden="true" className="size-4.5 text-primary" />
                Booking reference
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 p-5 pt-2">
              {booking.reference ? (
                <>
                  <p className="font-mono text-lg font-semibold tracking-wide text-foreground">
                    {booking.reference}
                  </p>
                  <div className="flex flex-wrap gap-2 print:hidden">
                    <CopyButton
                      value={booking.reference}
                      label="Copy reference"
                      ariaLabel="Copy booking reference"
                      size="sm"
                    />
                    {canDownloadTicket && (
                      <ETicketButton bookingId={booking.bookingId} reference={booking.reference} />
                    )}
                    {canDownloadTicket && (
                      <PrintButton
                        contentRef={bookingDetailRef}
                        documentTitle={`Flight booking ${booking.reference}`}
                        label="Print booking"
                        size="sm"
                      />
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  A reference is issued when the booking is paid and confirmed.
                </p>
              )}
              {canDownloadTicket && booking.reference && (
                <BookingQrCode
                  value={booking.reference}
                  reference={booking.reference}
                  className="self-center"
                />
              )}
              <Separator />
              <dl className="flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <BookingStatusBadge status={booking.status} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Trip</dt>
                  <dd className="text-foreground">{bookingTypeLabel(booking.type)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Adults</dt>
                  <dd className="tabular-nums text-foreground">{counts.adults}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Children</dt>
                  <dd className="tabular-nums text-foreground">{counts.children}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Infants</dt>
                  <dd className="tabular-nums text-foreground">{counts.infants}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-5 pb-2">
              <CardTitle as="h2" className="flex items-center gap-2 text-base">
                <ReceiptIcon aria-hidden="true" className="size-4.5 text-primary" />
                Payment summary
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 p-5 pt-2">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  {isPendingPayment || booking.status === 'expired' ? 'Total due' : 'Total paid'}
                </span>
                <span
                  aria-label={formatMoney(booking.totalMinor, PLATFORM_CURRENCY)}
                  className="font-mono text-xl font-semibold tabular-nums text-foreground"
                >
                  <AnimatedMoney amountMinor={booking.totalMinor} currency={PLATFORM_CURRENCY} />
                </span>
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Fares, taxes and passenger baggage fees in {PLATFORM_CURRENCY}. Refund amounts follow the airline&apos;s
                tiers shown before cancellation.
              </p>
            </CardContent>
          </Card>

          {booking.status === 'confirmed' && (
            <SeatMapSlot
              bookingId={booking.bookingId}
              segments={booking.segments}
              passengers={booking.passengers}
            />
          )}

          <Card className="print:hidden">
            <CardContent className="flex flex-col gap-2 p-5">
              <p className="text-sm font-medium text-foreground">Need to leave?</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Check the refund tier above the button before cancelling. After departure,
                cancellation is blocked.
              </p>
              <Button asChild variant="outline" size="sm" className="self-start">
                <Link href="/flights">Search other flights</Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
