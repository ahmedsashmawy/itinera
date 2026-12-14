'use client';

import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { CopyButton } from '@/components/shared/copy-button';
import { AnimatedCountdown, AnimatedMoney } from '@/components/shared/motion-primitives';
import { formatInTimeZone } from '@/lib/format/dates';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import type { CheckoutBooking, CheckoutPolicies } from './checkout-types';

export function BookingSummary({
  booking,
  seconds,
}: {
  booking: CheckoutBooking;
  seconds: number | null;
}) {
  const reference = booking.reference;
  const stale =
    booking.status === 'expired' || (seconds === 0 && booking.status === 'pending_payment');
  return (
    <section
      aria-label="Booking summary"
      className="min-w-0 self-start rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl">Booking summary</h2>
        <BookingStatusBadge
          status={seconds === 0 && booking.status === 'pending_payment' ? 'expired' : booking.status}
        />
      </div>
      {reference ? (
        <div className="my-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            Booking reference <span className="font-mono text-foreground">{reference}</span>
          </span>
          <CopyButton value={reference} size="sm" variant="ghost" ariaLabel="Copy booking reference" />
        </div>
      ) : (
        <p className="my-4 text-sm text-muted-foreground">
          A booking reference is issued once payment succeeds.
        </p>
      )}
      {'segments' in booking ? (
        <>
          <ul className="divide-y divide-border border-y border-border">
            {booking.segments.map((leg, i) => (
              <li key={i} className="space-y-1 py-3 text-sm">
                <h3 className="font-display text-base font-semibold">
                  {leg.airlineName || 'Flight'} <span className="font-mono">{leg.flightNumber}</span>
                </h3>
                <p className="capitalize">
                  {leg.cabinClass?.replaceAll('_', ' ')} ·{' '}
                  <span className="font-mono tabular-nums">{formatMoney(leg.priceMinor, PLATFORM_CURRENCY)}</span>
                </p>
                <p>
                  Departs{' '}
                  {leg.departureAirportId && <span className="font-mono">{leg.departureAirportId} </span>}
                  <time className="font-mono text-xs" dateTime={leg.departureUtc}>
                    {formatInTimeZone(leg.departureUtc, leg.departureTimeZone)}
                  </time>
                </p>
                <p>
                  Arrives {leg.arrivalAirportId && <span className="font-mono">{leg.arrivalAirportId} </span>}
                  <time className="font-mono text-xs" dateTime={leg.arrivalUtc}>
                    {formatInTimeZone(leg.arrivalUtc, leg.arrivalTimeZone)}
                  </time>
                </p>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 font-display text-base font-semibold">Passengers</h3>
          {booking.passengers.length ? (
            <ul className="mt-1 space-y-1 text-sm">
              {booking.passengers.map((person, i) => (
                <li key={i} className="break-words">
                  {person.name} ({person.passengerType}){person.seatNo && ` · Seat ${person.seatNo}`}
                  {person.extraBags.length > 0 && (
                    <>
                      {' '}
                      · {person.extraBags.length} extra {person.extraBags.length === 1 ? 'bag' : 'bags'}{' '}
                      <span className="font-mono tabular-nums">({formatMoney(person.feeMinor, PLATFORM_CURRENCY)})</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm">Add at least one passenger before paying.</p>
          )}
        </>
      ) : (
        <div className="space-y-2 border-t border-border pt-3 text-sm">
          <h3 className="font-display text-base font-semibold">{booking.hotel.name || 'Hotel stay'}</h3>
          <p>
            {booking.checkIn} to {booking.checkOut} · {booking.nights}{' '}
            {booking.nights === 1 ? 'night' : 'nights'}
          </p>
          <ul className="space-y-3">
            {booking.rooms.map((room, i) => (
              <li key={i}>
                <p>
                  Room {room.roomNumber} · {room.guests.adults}{' '}
                  {room.guests.adults === 1 ? 'adult' : 'adults'}
                  {room.guests.children > 0 &&
                    `, ${room.guests.children} ${room.guests.children === 1 ? 'child' : 'children'}`}
                </p>
                <p className="text-muted-foreground">
                  <span className="font-mono tabular-nums">
                    {formatMoney(room.pricePerNightMinor, PLATFORM_CURRENCY)}
                  </span>{' '}
                  per night ·{' '}
                  <span className="font-mono tabular-nums">{formatMoney(room.subtotalMinor, PLATFORM_CURRENCY)}</span>{' '}
                  total
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div
        className={`mt-5 flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-4 ${stale ? 'opacity-60' : ''}`}
      >
        <span className="text-sm font-semibold">
          {stale ? 'Previous total, no longer held' : `Total (${PLATFORM_CURRENCY})`}
        </span>
        <span aria-label={formatMoney(booking.totalMinor, PLATFORM_CURRENCY)}>
          <AnimatedMoney amountMinor={booking.totalMinor} currency={PLATFORM_CURRENCY} className="text-xl" />
        </span>
      </div>
      {booking.status === 'pending_payment' && booking.holdExpiresAt && (
        <div className="mt-3 flex items-center justify-between gap-2 text-sm">
          <span>Hold remaining</span>
          {seconds === null ? (
            <span className="font-mono">—</span>
          ) : (
            <span role="timer" aria-label={`${seconds} seconds remaining`}>
              <AnimatedCountdown secondsRemaining={seconds} />
            </span>
          )}
        </div>
      )}
    </section>
  );
}

export function PolicyTerms({ policies }: { policies: CheckoutPolicies }) {
  const { baggagePolicy, cancellationTiers } = policies;
  return (
    <div className="space-y-3 text-sm">
      <h3 className="font-display text-base font-semibold">Cancellation</h3>
      {cancellationTiers.length ? (
        <ul className="space-y-1.5">
          {cancellationTiers
            .toSorted((a, b) => b.daysBefore - a.daysBefore)
            .map((tier) => (
              <li
                key={tier.daysBefore}
                className="flex flex-wrap justify-between gap-1 border-b border-border pb-1.5"
              >
                <span>
                  At least {tier.daysBefore} {tier.daysBefore === 1 ? 'day' : 'days'} before{' '}
                  {policies.bookingType === 'flight' ? 'departure' : 'check-in'}
                </span>
                <span className="font-medium">{tier.refundPercent}% refund</span>
              </li>
            ))}
        </ul>
      ) : (
        <p>No cancellation refund tiers are listed.</p>
      )}
      {policies.bookingType === 'flight' ? (
        <>
          <h3 className="font-display text-base font-semibold">Baggage</h3>
          <p>
            {baggagePolicy ? (
              <>
                {baggagePolicy.freeBags} included per passenger, up to {baggagePolicy.maxBagKg} kg per bag. Up
                to {baggagePolicy.maxExtraBags} extra at{' '}
                <span className="font-mono tabular-nums">
                  {formatMoney(baggagePolicy.extraBagPriceMinor, PLATFORM_CURRENCY)}
                </span>{' '}
                each.
              </>
            ) : (
              'The airline has not provided baggage terms.'
            )}
          </p>
        </>
      ) : (
        <>
          <h3 className="font-display text-base font-semibold">Hotel times</h3>
          <p>
            Check-in {policies.checkInTime || 'unavailable'} · Check-out{' '}
            {policies.checkOutTime || 'unavailable'} (hotel local time)
          </p>
        </>
      )}
    </div>
  );
}
