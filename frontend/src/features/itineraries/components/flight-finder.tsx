'use client';

import * as React from 'react';
import Link from 'next/link';
import { AirplaneTiltIcon, ArrowsLeftRightIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState } from '@/components/shared/empty-state';
import { FieldError } from '@/components/shared/field-error';
import type { AirportRow } from '@/lib/api/types';
import { formatMoney } from '@/lib/format/money';
import { getItineraryFlights } from '../api';
import type { ItineraryFlightsView, SearchFlight } from '../types';

const CABIN_CLASSES = [
  { value: 'economy', label: 'Economy' },
  { value: 'premium_economy', label: 'Premium economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First' },
] as const;

const MAX_ADULTS_AND_CHILDREN = 9;

function flightCabinPrice(flight: SearchFlight, cabinClass: string): number | undefined {
  const cabin = flight.cabins.find((entry) => entry.cabinClass === cabinClass) ?? flight.cabins[0];
  return cabin?.priceMinor;
}

/** Local clock time at the airport, using the schedule's own timezone. */
function formatLocalTime(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

/** 155 -> "2h 35m", 40 -> "40m". */
function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours}h ${String(rest).padStart(2, '0')}m` : `${rest}m`;
}

function FlightRow({ flight, cabinClass }: { flight: SearchFlight; cabinClass: string }) {
  const price = flightCabinPrice(flight, cabinClass);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">
          {flight.airlineName} · {flight.flightNumber}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs tabular-nums text-foreground">
          <span>{formatLocalTime(flight.departureUtc, flight.timeZone)}</span>
          <ArrowsLeftRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <span>{formatLocalTime(flight.arrivalUtc, flight.arrivalTimeZone)}</span>
          <span className="text-muted-foreground">· {formatDuration(flight.durationMin)}</span>
        </p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          {flight.departureAirportId}
          <ArrowsLeftRightIcon className="size-3.5" aria-hidden="true" />
          {flight.arrivalAirportId}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {price !== undefined && (
          <span className="font-mono text-sm tabular-nums text-foreground">
            {formatMoney(price, 'USD')}
          </span>
        )}
        <Button asChild variant="outline" size="sm">
          <Link href={`/flights/${flight.flightId}`}>View flight</Link>
        </Button>
      </div>
    </li>
  );
}

/**
 * ITN-26: flights to the itinerary's destination. The backend derives the
 * destination from the set of cities, so this finder only supplies the origin,
 * dates, passengers and cabin.
 */
export function FlightFinder({
  itineraryId,
  airports,
  hasDays,
  defaultDate,
}: {
  itineraryId: string;
  airports: AirportRow[];
  hasDays: boolean;
  defaultDate: string;
}) {
  const [originAirportId, setOriginAirportId] = React.useState('');
  const [direction, setDirection] = React.useState<'round_trip' | 'one_way'>('round_trip');
  const [outboundDate, setOutboundDate] = React.useState(defaultDate);
  const [returnDate, setReturnDate] = React.useState('');
  const [adults, setAdults] = React.useState('1');
  const [children, setChildren] = React.useState('0');
  const [infants, setInfants] = React.useState('0');
  const [cabinClass, setCabinClass] = React.useState<string>('economy');
  const [result, setResult] = React.useState<ItineraryFlightsView | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errors, setErrors] = React.useState<
    Partial<Record<'origin' | 'returnDate' | 'passengers', string>>
  >({});

  const search = async () => {
    // The button is disabled without days, and the heading already says why.
    if (!hasDays) return;
    const adultCount = Math.max(1, Number(adults) || 1);
    const childCount = Math.max(0, Number(children) || 0);
    const infantCount = Math.max(0, Number(infants) || 0);

    // GEN-02: every problem is shown under its field, all at once.
    const next: typeof errors = {};
    if (!originAirportId) next.origin = 'Choose the airport you fly from.';
    if (direction === 'round_trip' && returnDate && outboundDate && returnDate < outboundDate) {
      next.returnDate = 'The return date cannot be before the outbound date.';
    }
    if (adultCount + childCount > MAX_ADULTS_AND_CHILDREN) {
      next.passengers = 'A search supports at most 9 adults and children together.';
    } else if (infantCount > adultCount) {
      next.passengers = 'There can be at most one infant per adult.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setLoading(true);
    try {
      const view = await getItineraryFlights(itineraryId, {
        originAirportId,
        direction,
        outboundDate: outboundDate || undefined,
        returnDate: direction === 'one_way' ? undefined : returnDate || undefined,
        adults: adultCount,
        children: childCount,
        infants: infantCount,
        cabinClass,
      });
      setResult(view);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load flights.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-foreground">Flights to your route</h2>
        <p className="text-xs text-muted-foreground">
          Search live inventory for the cities on this itinerary.
          {!hasDays && ' Add a day first so the destination is known.'}
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="flight-origin">From airport</Label>
          <select
            id="flight-origin"
            value={originAirportId}
            onChange={(event) => setOriginAirportId(event.target.value)}
            aria-invalid={Boolean(errors.origin)}
            aria-describedby={errors.origin ? 'flight-origin-error' : undefined}
            className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            disabled={loading}
          >
            <option value="">Choose an airport</option>
            {airports.map((airport) => (
              <option key={airport._id} value={airport._id}>
                {airport.name} ({airport._id})
              </option>
            ))}
          </select>
          <FieldError id="flight-origin-error" message={errors.origin} />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="flight-direction">Trip</Label>
          <Select
            value={direction}
            onValueChange={(value) => setDirection(value as 'round_trip' | 'one_way')}
          >
            <SelectTrigger id="flight-direction" aria-label="Trip direction">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="round_trip">Round trip</SelectItem>
              <SelectItem value="one_way">One way</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="flight-cabin">Cabin</Label>
          <Select value={cabinClass} onValueChange={setCabinClass}>
            <SelectTrigger id="flight-cabin" aria-label="Cabin class">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CABIN_CLASSES.map((cabin) => (
                <SelectItem key={cabin.value} value={cabin.value}>
                  {cabin.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="flight-outbound">Outbound date</Label>
          <Input
            id="flight-outbound"
            type="date"
            value={outboundDate}
            onChange={(event) => setOutboundDate(event.target.value)}
          />
        </div>

        {direction === 'round_trip' && (
          <div className="flex flex-col gap-1">
            <Label htmlFor="flight-return">Return date</Label>
            <Input
              id="flight-return"
              type="date"
              value={returnDate}
              onChange={(event) => setReturnDate(event.target.value)}
              aria-invalid={Boolean(errors.returnDate)}
              aria-describedby={errors.returnDate ? 'flight-return-error' : undefined}
            />
            <FieldError id="flight-return-error" message={errors.returnDate} />
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="flight-adults">Adults</Label>
            <Input
              id="flight-adults"
              type="number"
              min={1}
              max={MAX_ADULTS_AND_CHILDREN}
              value={adults}
              onChange={(event) => setAdults(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="flight-children">Children</Label>
            <Input
              id="flight-children"
              type="number"
              min={0}
              max={MAX_ADULTS_AND_CHILDREN}
              value={children}
              onChange={(event) => setChildren(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="flight-infants">Infants</Label>
            <Input
              id="flight-infants"
              type="number"
              min={0}
              max={MAX_ADULTS_AND_CHILDREN}
              value={infants}
              onChange={(event) => setInfants(event.target.value)}
              aria-invalid={Boolean(errors.passengers)}
              aria-describedby={errors.passengers ? 'flight-passengers-error' : undefined}
            />
          </div>
          <div className="col-span-3">
            <FieldError id="flight-passengers-error" message={errors.passengers} />
          </div>
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <Button type="button" size="sm" onClick={search} disabled={loading || !hasDays}>
            {loading ? 'Searching…' : 'Find flights'}
          </Button>
        </div>
      </div>

      {result && (
        <div className="flex flex-col gap-3">
          {result.data.length === 0 ? (
            <EmptyState
              title="No outbound flights"
              description="No flight matched these dates and passenger counts. Try another date or cabin."
              icon={<AirplaneTiltIcon className="size-5" aria-hidden="true" />}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium text-foreground">Outbound</h3>
                <Badge variant="secondary">{result.meta.total}</Badge>
              </div>
              <ul className="flex flex-col gap-2">
                {result.data.map((flight) => (
                  <FlightRow key={flight.flightId} flight={flight} cabinClass={cabinClass} />
                ))}
              </ul>
            </div>
          )}

          {direction === 'round_trip' && (result.returnData?.length ?? 0) > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium text-foreground">Return</h3>
                <Badge variant="secondary">{result.returnMeta?.total}</Badge>
              </div>
              <ul className="flex flex-col gap-2">
                {result.returnData?.map((flight) => (
                  <FlightRow key={flight.flightId} flight={flight} cabinClass={cabinClass} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
