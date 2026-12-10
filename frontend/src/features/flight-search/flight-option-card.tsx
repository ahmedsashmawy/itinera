'use client';

import { CheckCircleIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { formatMoney } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { KiboChoicebox } from '@/components/kibo/choicebox';
import { FlightTimeline } from './flight-timeline';
import { cabinClassLabel } from './labels';
import type { SearchCabin, SearchFlight } from './types';

export interface FlightOptionCardProps {
  flight: SearchFlight;
  airports: Record<string, { name: string }>;
  legLabel: string;
  selectedCabinId: string | null;
  onSelect: (cabin: SearchCabin) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * `FLT-11`: one scheduled flight with its priced cabins. Selecting a cabin is
 * the only interaction; the results panel owns which flight is chosen.
 */
export function FlightOptionCard({
  flight,
  airports,
  legLabel,
  selectedCabinId,
  onSelect,
  disabled = false,
  className,
}: FlightOptionCardProps) {
  const selected = selectedCabinId !== null;
  const departureName = airports[flight.departureAirportId]?.name;
  const arrivalName = airports[flight.arrivalAirportId]?.name;

  const cabinItems = flight.cabins.map((cabin) => ({
    id: cabin.cabinId,
    title: cabinClassLabel(cabin.cabinClass),
    subtitle: `${cabin.available} seat${cabin.available === 1 ? '' : 's'} left`,
    description: `${cabin.freeBags} free bag${cabin.freeBags === 1 ? '' : 's'} · up to ${cabin.maxBagKg} kg each`,
    meta: formatMoney(cabin.priceMinor, 'USD'),
    disabled,
  }));

  return (
    <article
      aria-label={`${legLabel} ${flight.airlineName} ${flight.flightNumber}`}
      className={cn(
        'flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-150 [transition-timing-function:var(--ease-out)] sm:p-5',
        selected ? 'border-primary ring-1 ring-primary/40' : 'border-border',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="outline" className="uppercase tracking-wide">
            {legLabel}
          </Badge>
          {selected && (
            <Badge className="gap-1">
              <CheckCircleIcon aria-hidden="true" weight="fill" className="size-3" />
              Selected
            </Badge>
          )}
        </div>
        {departureName && arrivalName && (
          <p className="min-w-0 truncate text-xs text-muted-foreground">
            {departureName} → {arrivalName}
          </p>
        )}
      </div>

      <FlightTimeline
        departureUtc={flight.departureUtc}
        arrivalUtc={flight.arrivalUtc}
        departureAirportId={flight.departureAirportId}
        arrivalAirportId={flight.arrivalAirportId}
        departureTimeZone={flight.timeZone}
        arrivalTimeZone={flight.arrivalTimeZone}
        durationMin={flight.durationMin}
        airlineName={flight.airlineName}
        flightNumber={flight.flightNumber}
      />

      {/* TODO(P3): #265 owns `/flights/[id]`; the link goes live with that route. */}
      <div className="flex justify-end">
        <Link
          href={`/flights/${flight.flightId}`}
          className="inline-flex min-h-9 items-center text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          View flight details
        </Link>
      </div>

      {flight.cabins.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
          No cabin on this flight matches your passenger count.
        </p>
      ) : (
        <KiboChoicebox
          items={cabinItems}
          value={selectedCabinId ?? ''}
          onChange={(cabinId) => {
            const cabin = flight.cabins.find((item) => item.cabinId === cabinId);
            if (cabin) onSelect(cabin);
          }}
          ariaLabel={`Cabins on ${flight.airlineName} ${flight.flightNumber}`}
        />
      )}
    </article>
  );
}
