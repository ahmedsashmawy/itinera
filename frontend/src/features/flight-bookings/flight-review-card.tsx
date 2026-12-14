'use client';

import { CircleCheck as CheckCircleIcon } from 'lucide-react';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { KiboChoicebox } from '@/components/kibo/choicebox';
import { FlightTimeline } from '@/features/flight-search/flight-timeline';
import { cabinClassLabel } from '@/features/flight-search/labels';
import type { FlightDetail } from './types';

export interface FlightReviewCardProps {
  flight: FlightDetail;
  legLabel: string;
  cabinId: string;
  seatsNeeded: number;
  onSelectCabin: (cabinId: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * `FLT-22` step 1: the chosen flight with its live cabins, so the traveler
 * confirms the exact fare that will be held. A cabin with fewer seats than the
 * party needs is shown but cannot be selected.
 */
export function FlightReviewCard({
  flight,
  legLabel,
  cabinId,
  seatsNeeded,
  onSelectCabin,
  disabled = false,
  className,
}: FlightReviewCardProps) {
  const selected = flight.cabins.find((cabin) => cabin.id === cabinId);
  const items = flight.cabins.map((cabin) => ({
    id: cabin.id,
    title: cabinClassLabel(cabin.cabinClass),
    subtitle:
      cabin.available < seatsNeeded
        ? `Only ${cabin.available} seat${cabin.available === 1 ? '' : 's'} left`
        : `${cabin.available} seat${cabin.available === 1 ? '' : 's'} left`,
    description: `${cabin.freeBags} free bag${cabin.freeBags === 1 ? '' : 's'} · up to ${cabin.maxBagKg} kg each`,
    meta: formatMoney(cabin.priceMinor, PLATFORM_CURRENCY),
    disabled: disabled || cabin.available < seatsNeeded,
  }));

  return (
    <section
      aria-label={`${legLabel} flight ${flight.airline.name} ${flight.flightNumber}`}
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5',
        selected ? 'border-primary ring-1 ring-primary/40' : undefined,
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="outline">
            {legLabel}
          </Badge>
          {selected && (
            <Badge className="gap-1">
              <CheckCircleIcon aria-hidden="true" fill="currentColor" className="size-3" />
              {cabinClassLabel(selected.cabinClass)}
            </Badge>
          )}
        </div>
        <p className="min-w-0 truncate text-xs text-muted-foreground">
          {flight.departureAirport.name} → {flight.arrivalAirport.name}
        </p>
      </div>

      <FlightTimeline
        departureUtc={flight.departureUtc}
        arrivalUtc={flight.arrivalUtc}
        departureAirportId={flight.departureAirportId}
        arrivalAirportId={flight.arrivalAirportId}
        departureTimeZone={flight.departure.timeZone}
        arrivalTimeZone={flight.arrival.timeZone}
        durationMin={flight.durationMin}
        airlineName={flight.airline.name}
        flightNumber={flight.flightNumber}
      />

      {flight.cabins.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
          No cabin is published on this flight.
        </p>
      ) : (
        <KiboChoicebox
          items={items}
          value={cabinId}
          onChange={onSelectCabin}
          ariaLabel={`Cabins on ${flight.airline.name} ${flight.flightNumber}`}
        />
      )}
    </section>
  );
}
