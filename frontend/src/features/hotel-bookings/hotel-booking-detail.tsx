'use client';

import * as React from 'react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowRight as ArrowRightIcon,
  Bed as BedIcon,
  Calendar as CalendarBlankIcon,
  Timer as ClockCountdownIcon,
  Ban as ProhibitIcon,
  ReceiptText as ReceiptIcon,
  Users as UsersIcon,
  CircleAlert as WarningCircleIcon,
} from 'lucide-react';
import { CircleCheckIcon } from '@/components/icons/circle-check-icon';
import type { AnimatedIconHandle } from '@/components/icons/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { BookingQrCode } from '@/components/shared/booking-qr-code';
import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CopyButton } from '@/components/shared/copy-button';
import { AnimatedCountdown, AnimatedMoney } from '@/components/shared/motion-primitives';
import { PrintButton } from '@/components/shared/print-button';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { formatInTimeZone } from '@/lib/format/dates';
import { formatMoney } from '@/lib/format/money';
import {
  PLATFORM_CURRENCY,
  REFUND_STATUS_LABELS,
  canReview,
  formatCalendarDate,
  guestSummary,
  holdSecondsLeft,
  plural,
  type CancellationQuote,
  type CancelledHotelBooking,
  type HotelBookingDetail as HotelBookingDetailData,
} from './hotel-booking-model';
import { StayReviewPanel } from './stay-review-panel';

function subscribeEverySecond(onTick: () => void) {
  const timer = window.setInterval(onTick, 1000);
  return () => window.clearInterval(timer);
}
function subscribeNever() {
  return () => {};
}
const wholeSecondNow = () => Math.floor(Date.now() / 1000) * 1000;
const noServerClock = () => null;

/**
 * Current time to the second while `active`, `null` during SSR and hydration,
 * so the countdown never renders a server clock that disagrees with the browser.
 */
function useSecondClock(active: boolean): number | null {
  return React.useSyncExternalStore(active ? subscribeEverySecond : subscribeNever, wholeSecondNow, noServerClock);
}

export function hotelBookingQueryKey(id: string) {
  return ['hotel-booking', id] as const;
}

export interface HotelBookingDetailProps {
  initialBooking: HotelBookingDetailData;
}

/**
 * `/bookings/hotels/[id]` client island (HTL-17, HTL-20, HTL-21, HTL-23):
 * reference, hold countdown, stay and rooms, total, the tier refund preview
 * and whole-reservation cancel, the refund status, and the stay review.
 */
export function HotelBookingDetail({ initialBooking }: HotelBookingDetailProps) {
  const queryClient = useQueryClient();
  const bookingId = initialBooking.id;
  const voucherRef = React.useRef<HTMLDivElement>(null);

  const bookingQuery = useQuery({
    queryKey: hotelBookingQueryKey(bookingId),
    queryFn: () => apiFetch<HotelBookingDetailData>(`/api/hotel-bookings/${encodeURIComponent(bookingId)}`),
    initialData: initialBooking,
    // A lapsed hold turns Expired when the backend sweep runs (every 30 s); poll until it does.
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.status === 'pending_payment' && holdSecondsLeft(data.holdExpiresAt, Date.now()) === 0 ? 10_000 : false;
    },
  });
  const booking = bookingQuery.data;

  const now = useSecondClock(booking.status === 'pending_payment');
  const secondsLeft = now === null ? null : holdSecondsLeft(booking.holdExpiresAt, now);
  const timeZone = booking.hotel.timeZone ?? 'UTC';
  const hotelName = booking.hotel.name ?? 'Your hotel';

  return (
    <div ref={voucherRef} className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground text-balance">{hotelName}</h1>
          <BookingStatusBadge status={booking.status} />
        </div>
        {booking.reference ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-muted-foreground">
                Booking reference{' '}
                <span className="font-mono text-base font-semibold text-foreground tabular-nums">{booking.reference}</span>
              </span>
              <CopyButton
                value={booking.reference}
                size="sm"
                ariaLabel={`Copy booking reference ${booking.reference}`}
                successMessage="Booking reference copied."
              />
            </div>
            {booking.status === 'confirmed' ? (
              <BookingQrCode value={booking.reference} reference={booking.reference} size={96} />
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">A booking reference is issued after payment.</p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href={`/hotels/${encodeURIComponent(booking.hotel.id)}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            View hotel
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
          {booking.status === 'confirmed' ? (
            <PrintButton
              contentRef={voucherRef}
              documentTitle={`Stay voucher ${booking.reference ?? booking.id}`}
              label="Print stay voucher"
              className="print:hidden"
            />
          ) : null}
        </div>
      </header>

      <StatusBanner booking={booking} secondsLeft={secondsLeft} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <section
            aria-labelledby="stay-heading"
            className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
          >
            <h2 id="stay-heading" className="font-display text-xl font-semibold text-foreground">
              Your stay
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <StayDate label="Check-in" date={booking.checkIn} time={booking.checkInTime} verb="from" />
              <StayDate label="Check-out" date={booking.checkOut} time={booking.checkOutTime} verb="by" />
              <div className="flex flex-col gap-1">
                <dt className="text-sm font-medium text-muted-foreground">Length</dt>
                <dd className="inline-flex items-center gap-1.5 text-sm text-foreground">
                  <CalendarBlankIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  {plural(booking.nights, 'night', 'nights')}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm font-medium text-muted-foreground">Guests</dt>
                <dd className="inline-flex items-center gap-1.5 text-sm text-foreground">
                  <UsersIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  {guestSummary(booking.guests)}
                </dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">
              Times are the hotel&apos;s local time ({formatInTimeZone(new Date(`${booking.checkIn}T12:00:00Z`), timeZone, 'shortTimeZone')}).
            </p>
          </section>

          <section
            aria-labelledby="rooms-heading"
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
          >
            <h2 id="rooms-heading" className="font-display text-xl font-semibold text-foreground">
              {plural(booking.rooms.length, 'Room', 'Rooms')}
            </h2>
            <ul className="flex flex-col divide-y divide-border">
              {booking.rooms.map((room) => (
                <li key={room.roomId} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <BedIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                      Room <span className="font-mono">{room.roomNumber}</span>
                    </span>
                    <span className="text-sm text-muted-foreground">{guestSummary(room.guests)}</span>
                  </div>
                  <div className="flex flex-col text-sm sm:items-end">
                    <span className="text-muted-foreground">
                      <span className="font-mono text-foreground tabular-nums">
                        {formatMoney(room.pricePerNightMinor, PLATFORM_CURRENCY)}
                      </span>{' '}
                      × {plural(room.nights, 'night', 'nights')}
                    </span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatMoney(room.subtotalMinor, PLATFORM_CURRENCY)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {canReview(booking.status) && (
            <div className="print:hidden">
              <StayReviewPanel bookingId={booking.id} hotelId={booking.hotel.id} hotelName={hotelName} />
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <section
            aria-labelledby="total-heading"
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
          >
            <h2 id="total-heading" className="inline-flex items-center gap-2 font-display text-lg font-semibold text-foreground">
              <ReceiptIcon aria-hidden="true" className="size-5 text-primary" />
              Total
            </h2>
            <AnimatedMoney
              amountMinor={booking.totalMinor}
              currency={PLATFORM_CURRENCY}
              className="text-3xl font-semibold text-foreground"
            />
            <p className="text-xs text-muted-foreground">
              Each room&apos;s nightly price at booking time × {plural(booking.nights, 'night', 'nights')}.
            </p>
            {booking.cancellation && <CancellationSummary cancellation={booking.cancellation} timeZone={timeZone} />}
          </section>

          {booking.status === 'confirmed' && (
            <div className="print:hidden">
              <CancelReservation
                booking={booking}
                onCancelled={(result) => {
                  queryClient.setQueryData(hotelBookingQueryKey(bookingId), result.booking);
                  void queryClient.invalidateQueries({ queryKey: ['hotel-bookings'] });
                }}
                onStale={() => void bookingQuery.refetch()}
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function StayDate({ label, date, time, verb }: { label: string; date: string; time?: string; verb: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="flex flex-col">
        <span className="font-mono text-base font-semibold text-foreground tabular-nums">
          {formatCalendarDate(date, { weekday: true })}
        </span>
        {time && (
          <span className="text-sm text-muted-foreground">
            {verb} <span className="font-mono tabular-nums">{time}</span>
          </span>
        )}
      </dd>
    </div>
  );
}

function StatusBanner({ booking, secondsLeft }: { booking: HotelBookingDetailData; secondsLeft: number | null }) {
  const confirmedIconRef = React.useRef<AnimatedIconHandle>(null);
  const shouldReduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (shouldReduceMotion) return;
    confirmedIconRef.current?.startAnimation();
  }, [shouldReduceMotion]);

  if (booking.status === 'pending_payment') {
    const lapsed = secondsLeft === 0;
    return (
      <Alert variant="warning" role="status">
        <ClockCountdownIcon aria-hidden="true" />
        <AlertTitle>{lapsed ? 'Your hold has run out' : 'Your rooms are on hold'}</AlertTitle>
        <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {lapsed
              ? 'The rooms are being released. Search again to book this stay.'
              : 'Pay before the timer ends or the rooms go back on sale. Nothing is charged until checkout.'}
          </span>
          {lapsed ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/hotels/${encodeURIComponent(booking.hotel.id)}`}>Search again</Link>
            </Button>
          ) : (
            <div className="flex items-center gap-3">
              {secondsLeft !== null && (
                <span className="text-sm" aria-label={`${Math.ceil(secondsLeft / 60)} minutes left`}>
                  <AnimatedCountdown secondsRemaining={secondsLeft} className="text-lg font-semibold" />
                </span>
              )}
              <Button asChild variant="accent" size="sm">
                <Link href={`/checkout/hotel/${encodeURIComponent(booking.id)}`}>
                  Continue to payment
                  <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          )}
        </AlertDescription>
      </Alert>
    );
  }
  if (booking.status === 'confirmed') {
    return (
      <Alert variant="success" role="status" className="animate-itinera-in">
        <CircleCheckIcon
          ref={confirmedIconRef}
          size={16}
          aria-hidden="true"
          className="size-4"
        />
        <AlertTitle>Your stay is confirmed</AlertTitle>
        <AlertDescription>
          All {plural(booking.rooms.length, 'room is', 'rooms are')} reserved for you. Show the booking reference at check-in.
        </AlertDescription>
      </Alert>
    );
  }
  if (booking.status === 'expired') {
    return (
      <Alert variant="warning">
        <ClockCountdownIcon aria-hidden="true" />
        <AlertTitle>This hold expired</AlertTitle>
        <AlertDescription>Payment wasn&apos;t completed within 10 minutes, so the rooms were released and nothing was charged.</AlertDescription>
      </Alert>
    );
  }
  return null;
}

function CancellationSummary({
  cancellation,
  timeZone,
}: {
  cancellation: NonNullable<HotelBookingDetailData['cancellation']>;
  timeZone: string;
}) {
  return (
    <dl className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
      <div className="flex justify-between gap-3">
        <dt className="text-muted-foreground">Cancelled</dt>
        <dd className="font-mono text-foreground tabular-nums">{formatInTimeZone(cancellation.at, timeZone, 'date')}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-muted-foreground">Refund ({cancellation.refundPercent}%)</dt>
        <dd className="font-mono font-semibold text-foreground tabular-nums">
          {formatMoney(cancellation.refundMinor, PLATFORM_CURRENCY)}
        </dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-muted-foreground">Cancellation fee</dt>
        <dd className="font-mono text-foreground tabular-nums">{formatMoney(cancellation.feeMinor, PLATFORM_CURRENCY)}</dd>
      </div>
      {cancellation.refundMinor > 0 && (
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Refund status</dt>
          <dd className="text-right text-foreground">
            {cancellation.refundStatus ? REFUND_STATUS_LABELS[cancellation.refundStatus] : 'Refund processing'}
          </dd>
        </div>
      )}
    </dl>
  );
}

function CancelReservation({
  booking,
  onCancelled,
  onStale,
}: {
  booking: HotelBookingDetailData;
  onCancelled: (result: CancelledHotelBooking) => void;
  onStale: () => void;
}) {
  const [quote, setQuote] = React.useState<CancellationQuote | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const preview = booking.cancellationPreview;
  const closed = preview ? !preview.allowed : false;

  const cancelPath = `/api/hotel-bookings/${encodeURIComponent(booking.id)}/cancel`;
  const previewMutation = useMutation({
    mutationFn: () => apiFetch<CancellationQuote>(cancelPath, { method: 'POST', body: JSON.stringify({ confirm: false }) }),
  });
  const cancelMutation = useMutation({
    mutationFn: () => apiFetch<CancelledHotelBooking>(cancelPath, { method: 'POST', body: JSON.stringify({ confirm: true }) }),
  });

  const explain = (error: unknown) => {
    if (error instanceof ApiRequestError && error.code === 'VERSION_CONFLICT') {
      onStale();
      return 'This reservation can no longer be cancelled: cancellation closes on the check-in date.';
    }
    return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  };

  // HTL-21: always show the refund computed now ({ confirm: false }) before cancelling.
  const openPreview = async () => {
    setNotice(null);
    try {
      const fresh = await previewMutation.mutateAsync();
      if (!fresh.allowed) {
        setNotice('Cancellation closes on the check-in date, so this reservation can no longer be cancelled.');
        onStale();
        return;
      }
      setQuote(fresh);
    } catch (error) {
      setNotice(explain(error));
    }
  };

  const confirmCancel = async () => {
    try {
      const result = await cancelMutation.mutateAsync();
      setQuote(null);
      onCancelled(result);
      toast.success(
        result.refund.refundMinor > 0
          ? `Reservation cancelled. ${formatMoney(result.refund.refundMinor, PLATFORM_CURRENCY)} will be refunded.`
          : 'Reservation cancelled. This stay had no refund left.',
      );
    } catch (error) {
      setQuote(null);
      setNotice(explain(error));
    }
  };

  return (
    <section
      aria-labelledby="cancel-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
    >
      <h2 id="cancel-heading" className="font-display text-lg font-semibold text-foreground">
        Cancellation
      </h2>
      {preview && (
        <p className="text-sm text-muted-foreground">
          {preview.allowed ? (
            <>
              Cancelling today refunds{' '}
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {formatMoney(preview.refundMinor, PLATFORM_CURRENCY)}
              </span>{' '}
              ({preview.refundPercent}% of the total, {plural(preview.daysRemaining, 'day', 'days')} before check-in).
            </>
          ) : (
            'Cancellation closed on the check-in date.'
          )}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        The whole reservation is cancelled together; single rooms can&apos;t be cancelled on their own.
      </p>
      {notice && (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      <Button
        type="button"
        variant="outline"
        className="text-status-danger"
        disabled={closed || previewMutation.isPending}
        onClick={() => void openPreview()}
      >
        <ProhibitIcon aria-hidden="true" data-icon="inline-start" />
        {previewMutation.isPending ? 'Checking refund…' : 'Cancel reservation'}
      </Button>

      <ConfirmDialog
        open={quote !== null}
        onOpenChange={(open) => {
          if (!open) setQuote(null);
        }}
        title="Cancel this reservation?"
        confirmLabel="Cancel reservation"
        cancelLabel="Keep reservation"
        isPending={cancelMutation.isPending}
        onConfirm={confirmCancel}
        description={
          quote && (
            <span className="flex flex-col gap-3">
              <span>
                All {plural(booking.rooms.length, 'room', 'rooms')} are released for your dates. The refund follows the
                hotel&apos;s tier for {plural(quote.daysRemaining, 'day', 'days')} before check-in, on the full total.
              </span>
              <span className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-surface-subtle p-3 text-sm">
                <span>Total paid</span>
                <span className="text-right font-mono tabular-nums">{formatMoney(booking.totalMinor, PLATFORM_CURRENCY)}</span>
                <span>Refund ({quote.refundPercent}%)</span>
                <span className="text-right font-mono font-semibold text-foreground tabular-nums">
                  {formatMoney(quote.refundMinor, PLATFORM_CURRENCY)}
                </span>
                <span>Cancellation fee</span>
                <span className="text-right font-mono tabular-nums">{formatMoney(quote.feeMinor, PLATFORM_CURRENCY)}</span>
              </span>
            </span>
          )
        }
      />
    </section>
  );
}
