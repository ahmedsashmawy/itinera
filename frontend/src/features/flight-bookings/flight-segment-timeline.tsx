import { ArrowRightIcon, ClockIcon } from '@phosphor-icons/react/dist/ssr';
import { formatDuration } from '@/lib/format/dates';
import { cabinClassLabel, formatBookingInstant, routeLabel } from './booking-format';
import type { BookingSegment } from './my-bookings-types';

/**
 * TODO(P3): #265 publishes `<FlightTimelineMeta />`, which renders the same
 * segment instants with the GEN-06 short IANA zone label. Swap this local block
 * for that component as soon as the P3 branch merges; until then keep the zone
 * abbreviation beside every clock so travellers never read a bare UTC time.
 */
export function FlightSegmentTimeline({ segments }: { segments: BookingSegment[] }) {
  if (segments.length === 0) {
    return <p className="text-sm text-muted-foreground">No flight segments are attached.</p>;
  }

  return (
    <ol className="flex flex-col gap-4">
      {segments.map((segment, index) => {
        const label = segments.length > 1 ? (index === 0 ? 'Outbound' : 'Return') : 'Flight';
        return (
          <li
            key={`${segment.flightId}-${index}`}
            className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {label}
                </span>
                <span className="font-display text-base font-semibold text-foreground">
                  {segment.airlineName ?? 'Airline'}
                </span>
                {segment.flightNumber && (
                  <span className="font-mono text-sm tabular-nums text-muted-foreground">
                    {segment.flightNumber}
                  </span>
                )}
              </div>
              <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-foreground">
                {cabinClassLabel(segment.cabinClass)}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
              <div className="flex flex-col gap-0.5">
                <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
                  {formatBookingInstant(segment.departureUtc, segment.departureTimeZone, 'time')}
                  <span className="ml-1.5 align-middle text-xs font-medium text-muted-foreground">
                    {formatBookingInstant(segment.departureUtc, segment.departureTimeZone, 'shortTimeZone')}
                  </span>
                </p>
                <p className="text-sm font-medium text-foreground">
                  {segment.departureAirportId ?? routeLabel(segment.departureAirportId, segment.arrivalAirportId)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatBookingInstant(segment.departureUtc, segment.departureTimeZone, 'date')}
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground sm:flex-col">
                <span className="hidden h-px flex-1 bg-border sm:block" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <ClockIcon aria-hidden="true" className="size-3.5" />
                  {segment.durationMin ? formatDuration(segment.durationMin) : '—'}
                </span>
                <ArrowRightIcon aria-hidden="true" className="size-4 sm:rotate-90" />
                <span className="hidden h-px flex-1 bg-border sm:block" aria-hidden="true" />
              </div>

              <div className="flex flex-col gap-0.5 sm:text-right">
                <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
                  {formatBookingInstant(segment.arrivalUtc, segment.arrivalTimeZone, 'time')}
                  <span className="ml-1.5 align-middle text-xs font-medium text-muted-foreground">
                    {formatBookingInstant(segment.arrivalUtc, segment.arrivalTimeZone, 'shortTimeZone')}
                  </span>
                </p>
                <p className="text-sm font-medium text-foreground">
                  {segment.arrivalAirportId ?? '—'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatBookingInstant(segment.arrivalUtc, segment.arrivalTimeZone, 'date')}
                </p>
              </div>
            </div>

            <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
              {routeLabel(segment.departureAirportId, segment.arrivalAirportId)} ·{' '}
              {segment.baggage.freeBags} free {segment.baggage.freeBags === 1 ? 'bag' : 'bags'} up to{' '}
              {segment.baggage.maxBagKg} kg
            </p>
          </li>
        );
      })}
    </ol>
  );
}
