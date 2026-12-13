import { FlightTimelineMeta } from '@/features/flights/flight-timeline-meta';
import { cabinClassLabel, routeLabel } from './booking-format';
import type { BookingSegment } from './my-bookings-types';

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
            className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-sm font-medium text-muted-foreground">{label}</span>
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

            <FlightTimelineMeta
              departureAirportId={segment.departureAirportId ?? '—'}
              arrivalAirportId={segment.arrivalAirportId ?? '—'}
              departureUtc={segment.departureUtc}
              arrivalUtc={segment.arrivalUtc}
              departureTimeZone={segment.departureTimeZone}
              arrivalTimeZone={segment.arrivalTimeZone}
              durationMin={segment.durationMin ?? 0}
            />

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
