'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRightIcon, Building2Icon, CompassIcon, PlaneIcon } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { KiboCombobox, type ComboboxOption } from '@/components/kibo/combobox';
import type { AirportRow, CityRow, CountryRow } from '@/lib/api/types';

const DEFAULT_AIRPORTS: ComboboxOption[] = [
  { value: 'CAI', label: 'Cairo International (CAI)', meta: 'Africa/Cairo' },
  { value: 'LHR', label: 'London Heathrow (LHR)', meta: 'Europe/London' },
  { value: 'JFK', label: 'New York JFK (JFK)', meta: 'America/New_York' },
  { value: 'DXB', label: 'Dubai International (DXB)', meta: 'Asia/Dubai' },
  { value: 'CDG', label: 'Paris Charles de Gaulle (CDG)', meta: 'Europe/Paris' },
  { value: 'HND', label: 'Tokyo Haneda (HND)', meta: 'Asia/Tokyo' },
];

export function QuickSearchBar({
  airports = [],
  cities,
  countries,
  defaultDepartureDate = '2027-12-01',
  defaultCheckIn = '2027-12-01',
  defaultCheckOut = '2027-12-05',
}: {
  airports?: AirportRow[];
  cities: CityRow[];
  countries: CountryRow[];
  defaultDepartureDate?: string;
  defaultCheckIn?: string;
  defaultCheckOut?: string;
}) {
  const router = useRouter();
  const [from, setFrom] = React.useState('CAI');
  const [to, setTo] = React.useState('JFK');
  const [departureDate, setDepartureDate] = React.useState(defaultDepartureDate);
  const [adults, setAdults] = React.useState('1');

  const [cityId, setCityId] = React.useState(cities[0]?._id ?? 'cairo');
  const [checkIn, setCheckIn] = React.useState(defaultCheckIn);
  const [checkOut, setCheckOut] = React.useState(defaultCheckOut);
  const [guests, setGuests] = React.useState('2');

  const [itineraryQuery, setItineraryQuery] = React.useState('');
  const [itineraryCountry, setItineraryCountry] = React.useState('');

  const airportOptions = React.useMemo<ComboboxOption[]>(() => {
    if (airports.length > 0) {
      return airports.map((a) => ({
        value: a._id,
        label: `${a.name} (${a._id})`,
        meta: a.timeZone,
        keywords: [a._id, a.name, a.cityId, a.countryCode],
      }));
    }
    return DEFAULT_AIRPORTS;
  }, [airports]);

  const cityOptions = React.useMemo<ComboboxOption[]>(() => {
    if (cities.length > 0) {
      return cities.map((c) => ({
        value: c._id,
        label: c.name,
        meta: c.countryCode,
      }));
    }
    return [
      { value: 'cairo', label: 'Cairo', meta: 'EG' },
      { value: 'london', label: 'London', meta: 'GB' },
      { value: 'new_york', label: 'New York', meta: 'US' },
      { value: 'tokyo', label: 'Tokyo', meta: 'JP' },
    ];
  }, [cities]);

  const countryOptions = React.useMemo<ComboboxOption[]>(() => {
    if (countries.length > 0) {
      return countries.map((c) => ({
        value: c._id,
        label: c.name,
        meta: c.currency,
      }));
    }
    return [
      { value: 'EG', label: 'Egypt', meta: 'EGP' },
      { value: 'GB', label: 'United Kingdom', meta: 'GBP' },
      { value: 'US', label: 'United States', meta: 'USD' },
      { value: 'JP', label: 'Japan', meta: 'JPY' },
    ];
  }, [countries]);

  const submitFlight = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from) params.set('departureAirportId', from);
    if (to) params.set('arrivalAirportId', to);
    if (departureDate) params.set('departureDate', departureDate);
    if (adults) params.set('adults', adults);
    router.push(`/flights?${params.toString()}`);
  };

  const submitHotel = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (cityId) params.set('cityId', cityId);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests) params.set('guests', guests);
    router.push(`/hotels?${params.toString()}`);
  };

  const submitItinerary = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (itineraryQuery.trim()) params.set('search', itineraryQuery.trim());
    if (itineraryCountry) params.set('country', itineraryCountry);
    router.push(`/itineraries/explore?${params.toString()}`);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_14px_38px_-24px_rgba(18,60,59,0.28)] sm:p-6">
      <Tabs defaultValue="flights">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="flights">
            <PlaneIcon className="size-4" />
            Flights
          </TabsTrigger>
          <TabsTrigger value="hotels">
            <Building2Icon className="size-4" />
            Hotels
          </TabsTrigger>
          <TabsTrigger value="itineraries">
            <CompassIcon className="size-4" />
            Public Itineraries
          </TabsTrigger>
        </TabsList>

        <TabsContent value="flights">
          <form onSubmit={submitFlight} className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
              <Label>Departure airport</Label>
              <KiboCombobox
                options={airportOptions}
                value={from}
                onChange={setFrom}
                placeholder="Origin IATA"
                ariaLabel="Departure airport"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
              <Label>Arrival airport</Label>
              <KiboCombobox
                options={airportOptions}
                value={to}
                onChange={setTo}
                placeholder="Destination IATA"
                ariaLabel="Arrival airport"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
              <Label htmlFor="home-flight-date">Departure date</Label>
              <Input
                id="home-flight-date"
                type="date"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-1">
              <Label htmlFor="home-flight-adults">Adults</Label>
              <Input
                id="home-flight-adults"
                type="number"
                min={1}
                max={9}
                value={adults}
                onChange={(e) => setAdults(e.target.value)}
              />
            </div>
            <div className="min-w-0 sm:col-span-2 lg:col-span-3">
              <Button type="submit" variant="accent" className="w-full">
                Search flights
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
            </div>
          </form>
        </TabsContent>

        <TabsContent value="hotels">
          <form onSubmit={submitHotel} className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
              <Label>Destination city</Label>
              <KiboCombobox
                options={cityOptions}
                value={cityId}
                onChange={setCityId}
                placeholder="Choose a city"
                ariaLabel="Destination city"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
              <Label htmlFor="home-hotel-checkin">Check-in</Label>
              <Input
                id="home-hotel-checkin"
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
              <Label htmlFor="home-hotel-checkout">Check-out</Label>
              <Input
                id="home-hotel-checkout"
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-1">
              <Label htmlFor="home-hotel-guests">Guests</Label>
              <Input
                id="home-hotel-guests"
                type="number"
                min={1}
                max={12}
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
              />
            </div>
            <div className="min-w-0 sm:col-span-2 lg:col-span-2">
              <Button type="submit" variant="accent" className="w-full">
                Find stays
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
            </div>
          </form>
        </TabsContent>

        <TabsContent value="itineraries">
          <form
            onSubmit={submitItinerary}
            className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
          >
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-6">
              <Label htmlFor="home-itinerary-q">Keyword or destination</Label>
              <Input
                id="home-itinerary-q"
                placeholder="Kyoto rail loop, Nile cruise, autumn museums..."
                value={itineraryQuery}
                onChange={(e) => setItineraryQuery(e.target.value)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-4">
              <Label>Country filter</Label>
              <KiboCombobox
                options={countryOptions}
                value={itineraryCountry}
                onChange={setItineraryCountry}
                allowClear
                placeholder="Any country"
                ariaLabel="Country filter"
              />
            </div>
            <div className="min-w-0 sm:col-span-2 lg:col-span-2">
              <Button type="submit" variant="accent" className="w-full">
                Explore
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
            </div>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
