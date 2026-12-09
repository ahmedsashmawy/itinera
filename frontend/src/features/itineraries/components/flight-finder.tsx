'use client';

import * as React from 'react';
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

function flightCabinPrice(flight: SearchFlight, cabinClass: string): number | undefined {
  const cabin = flight.cabins.find((entry) => entry.cabinClass === cabinClass) ?? flight.cabins[0];
  return cabin?.priceMinor;
}

function FlightRow({ flight, cabinClass }: { flight: SearchFlight; cabinClass: string }) {
  const price = flightCabinPrice(flight, cabinClass);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">
          {flight.airlineName} · {flight.flightNumber}
        </p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          {flight.departureAirportId}
          <ArrowsLeftRightIcon className="size-3.5" aria-hidden="true" />
          {flight.arrivalAirportId}
        </p>
      </div>
      {price !== undefined && (
        <span className="font-mono text-sm tabular-nums text-foreground">
          {formatMoney(price, 'USD')}
        </span>
      )}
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
  defaultDate,
}: {
  itineraryId: string;
  airports: AirportRow[];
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

  const search = async () => {
    if (!originAirportId) {
      toast.error('Choose the airport you fly from.');
      return;
    }
    setLoading(true);
    try {
      const view = await getItineraryFlights(itineraryId, {
        originAirportId,
        direction,
        outboundDate: outboundDate || undefined,
        returnDate: direction === 'one_way' ? undefined : returnDate || undefined,
        adults: Math.max(1, Number(adults) || 1),
        children: Number(children) || 0,
        infants: Number(infants) || 0,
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
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="flight-origin">From airport</Label>
          <select
            id="flight-origin"
            value={originAirportId}
            onChange={(event) => setOriginAirportId(event.target.value)}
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
            />
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="flight-adults">Adults</Label>
            <Input
              id="flight-adults"
              type="number"
              min={1}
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
              value={infants}
              onChange={(event) => setInfants(event.target.value)}
            />
          </div>
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <Button type="button" size="sm" onClick={search} disabled={loading}>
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
