'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AirplaneTiltIcon,
  ArrowRightIcon,
  ArrowsLeftRightIcon,
  BuildingsIcon,
} from '@phosphor-icons/react';
import { CompassIcon as SnapCompassIcon } from '@/components/icons/compass-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SlidingPill } from '@/components/shared/motion-primitives';
import { AirportPicker } from '@/components/pickers/airport-picker';
import { DateRangePicker, type DateRangeValue } from '@/components/pickers/date-range-picker';
import {
  TravellersPicker,
  type TravellersValue,
} from '@/components/pickers/travellers-picker';
import { CityPicker, CountryPicker } from '@/components/pickers/location-pickers';
import { Stepper } from '@/components/pickers/stepper';
import type { AirportRow, CityRow, CountryRow } from '@/lib/api/types';

type SearchTab = 'flights' | 'hotels' | 'itineraries';

const DEFAULT_TRAVELLERS: TravellersValue = {
  adults: 1,
  children: 0,
  infants: 0,
  cabin: 'economy',
};

const DEFAULT_GUESTS: TravellersValue = {
  adults: 2,
  children: 0,
  infants: 0,
  cabin: 'economy',
};

/**
 * The home quick search: picker-only fields (no native inputs) laid out as one
 * segmented bar inside the card on md+, stacked on phones. Submission keeps the
 * exact destinations and query keys the previous markup used.
 */
export function QuickSearchBar({
  cities,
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
  const [isPending, startTransition] = React.useTransition();
  const [activeTab, setActiveTab] = React.useState<SearchTab>('flights');
  const [swapTurns, setSwapTurns] = React.useState(0);

  const [from, setFrom] = React.useState('CAI');
  const [to, setTo] = React.useState('JFK');
  const [departureDate, setDepartureDate] = React.useState(defaultDepartureDate);
  const [fromOpen, setFromOpen] = React.useState(false);
  const [toOpen, setToOpen] = React.useState(false);
  const [flightDateOpen, setFlightDateOpen] = React.useState(false);
  const [flightTravellers, setFlightTravellers] = React.useState<TravellersValue>(DEFAULT_TRAVELLERS);

  // The hotel city picker is scoped to a country, so the bar carries a country
  // segment. Both seed from the server reference list and stay pickable.
  const defaultCity = cities[0];
  const [hotelCountry, setHotelCountry] = React.useState(defaultCity?.countryCode ?? '');
  const [cityId, setCityId] = React.useState(defaultCity?._id ?? '');
  const [checkIn, setCheckIn] = React.useState(defaultCheckIn);
  const [checkOut, setCheckOut] = React.useState(defaultCheckOut);
  const [hotelDatesOpen, setHotelDatesOpen] = React.useState(false);
  const [hotelDateError, setHotelDateError] = React.useState<string | null>(null);
  const [hotelTravellers, setHotelTravellers] = React.useState<TravellersValue>(DEFAULT_GUESTS);
  const [rooms, setRooms] = React.useState(1);

  const [itineraryQuery, setItineraryQuery] = React.useState('');
  const [itineraryCountry, setItineraryCountry] = React.useState('');
  const {
    ref: compassRef,
    start: spinCompass,
    triggerProps: compassTriggerProps,
  } = useIconTrigger();

  const handleSwapAirports = () => {
    setFrom(to);
    setTo(from);
    setSwapTurns((t) => t + 1);
  };

  // From -> To -> Dates: picking a value in one segment opens the next.
  const handleFromChange = (iata: string) => {
    setFrom(iata);
    setFromOpen(false);
    setToOpen(true);
  };

  const handleToChange = (iata: string) => {
    setTo(iata);
    setToOpen(false);
    setFlightDateOpen(true);
  };

  const submitFlight = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from) params.set('departureAirportId', from);
    if (to) params.set('arrivalAirportId', to);
    if (departureDate) params.set('departureDate', departureDate);
    params.set('adults', String(flightTravellers.adults));
    if (flightTravellers.children > 0) params.set('children', String(flightTravellers.children));
    if (flightTravellers.infants > 0) params.set('infants', String(flightTravellers.infants));
    if (flightTravellers.cabin !== 'economy') params.set('cabinClass', flightTravellers.cabin);
    startTransition(() => {
      router.push(`/flights?${params.toString()}`);
    });
  };

  const handleHotelCountryChange = (code: string) => {
    setHotelCountry(code);
    setCityId('');
  };

  const handleHotelDatesChange = (value: DateRangeValue) => {
    setHotelDateError(null);
    setCheckIn(value.from ?? '');
    setCheckOut(value.to ?? '');
  };

  const submitHotel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setHotelDateError('Select both check-in and check-out dates.');
      setHotelDatesOpen(true);
      return;
    }
    setHotelDateError(null);
    const params = new URLSearchParams();
    if (cityId) params.set('cityId', cityId);
    params.set('checkIn', checkIn);
    params.set('checkOut', checkOut);
    params.set('guests', String(hotelTravellers.adults + hotelTravellers.children));
    if (rooms > 1) params.set('rooms', String(rooms));
    startTransition(() => {
      router.push(`/hotels?${params.toString()}`);
    });
  };

  const submitItinerary = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (itineraryQuery.trim()) params.set('search', itineraryQuery.trim());
    if (itineraryCountry) params.set('country', itineraryCountry);
    startTransition(() => {
      router.push(`/itineraries/explore?${params.toString()}`);
    });
  };

  const tabs: Array<{
    id: SearchTab;
    label: string;
    shortLabel: string;
    Icon?: typeof AirplaneTiltIcon;
  }> = [
    { id: 'flights', label: 'Flights', shortLabel: 'Flights', Icon: AirplaneTiltIcon },
    { id: 'hotels', label: 'Hotels', shortLabel: 'Hotels', Icon: BuildingsIcon },
    {
      id: 'itineraries',
      label: 'Public Itineraries',
      shortLabel: 'Itineraries',
    },
  ];

  return (
    <div className="rounded-2xl border border-border bg-card p-2 shadow-[var(--shadow-dock)]">
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          const next = v as SearchTab;
          setActiveTab(next);
          if (next === 'itineraries') {
            spinCompass();
          }
        }}
      >
        <TabsList className="isolate mb-1 grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
          {tabs.map(({ id, label, shortLabel, Icon }) => {
            const isSelected = activeTab === id;
            return (
              <TabsTrigger
                key={id}
                value={id}
                aria-label={label}
                className="relative z-0 px-1.5 text-xs data-[state=active]:bg-transparent data-[state=active]:shadow-none sm:px-3 sm:text-sm"
                {...(id === 'itineraries' ? compassTriggerProps : undefined)}
              >
                {isSelected ? <SlidingPill layoutId="quick-search-tab-pill" /> : null}
                {id === 'itineraries' ? (
                  <SnapCompassIcon
                    ref={compassRef}
                    trigger="manual"
                    size={16}
                    strokeWidth={1.65}
                    filled={isSelected ? 'light' : false}
                    aria-hidden="true"
                    className="hidden size-3.5 min-[360px]:inline-block sm:size-4"
                  />
                ) : Icon ? (
                  <Icon
                    aria-hidden="true"
                    weight={isSelected ? 'duotone' : 'regular'}
                    className="hidden size-3.5 min-[360px]:inline-block sm:size-4"
                  />
                ) : null}
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{label}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="flights" forceMount className="data-[state=inactive]:hidden">
          <form
            onSubmit={submitFlight}
            className="flex flex-col gap-2 rounded-2xl p-1 md:flex-row md:items-stretch md:gap-1"
          >
            <AirportPicker
              label="Departure airport"
              value={from}
              onChange={handleFromChange}
              direction="from"
              appearance="bar"
              open={fromOpen}
              onOpenChange={setFromOpen}
              exclude={to}
              className="min-w-0 md:flex-[1.4]"
            />
            <div className="flex shrink-0 justify-end md:items-center">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleSwapAirports}
                    aria-label="Swap departure and arrival airports"
                    className="size-10 shrink-0"
                  >
                    <span
                      style={{ transform: `rotate(${swapTurns * 180}deg)` }}
                      className="inline-flex items-center justify-center transition-transform duration-300 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none"
                    >
                      <ArrowsLeftRightIcon aria-hidden="true" className="size-4" />
                    </span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Swap origin &amp; destination</TooltipContent>
              </Tooltip>
            </div>
            <AirportPicker
              label="Arrival airport"
              value={to}
              onChange={handleToChange}
              direction="to"
              appearance="bar"
              open={toOpen}
              onOpenChange={setToOpen}
              exclude={from}
              className="min-w-0 md:flex-[1.4]"
            />
            <DateRangePicker
              label="Departure date"
              mode="single"
              startLabel="Depart"
              endLabel="Return"
              value={{ from: departureDate }}
              onChange={(value) => setDepartureDate(value.from ?? '')}
              appearance="bar"
              open={flightDateOpen}
              onOpenChange={setFlightDateOpen}
              className="min-w-0 md:flex-1"
            />
            <TravellersPicker
              value={flightTravellers}
              onChange={setFlightTravellers}
              appearance="bar"
              className="min-w-0 md:flex-1"
            />
            <Button
              type="submit"
              variant="accent"
              size="lg"
              disabled={isPending}
              className="h-12 w-full shrink-0 md:h-14 md:w-auto"
            >
              {isPending ? 'Searching…' : 'Search flights'}
              <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="hotels" forceMount className="data-[state=inactive]:hidden">
          <form onSubmit={submitHotel}>
            <div className="flex flex-col gap-2 rounded-2xl p-1 md:flex-row md:items-stretch md:gap-1">
              <CountryPicker
                label="Country"
                value={hotelCountry}
                onChange={handleHotelCountryChange}
                appearance="bar"
                className="min-w-0 md:flex-1"
              />
              <CityPicker
                label="Destination city"
                value={cityId}
                onChange={setCityId}
                countryCode={hotelCountry}
                appearance="bar"
                placeholder="Choose a city"
                className="min-w-0 md:flex-[1.3]"
              />
              <DateRangePicker
                label="Check-in & check-out"
                mode="range"
                startLabel="Check-in"
                endLabel="Check-out"
                nightsLabel="nights"
                value={{ from: checkIn, to: checkOut }}
                onChange={handleHotelDatesChange}
                appearance="bar"
                open={hotelDatesOpen}
                onOpenChange={setHotelDatesOpen}
                invalid={Boolean(hotelDateError)}
                className="min-w-0 md:flex-[1.4]"
              />
              <TravellersPicker
                label="Guests"
                value={hotelTravellers}
                onChange={setHotelTravellers}
                showCabin={false}
                hideInfants
                maxTotal={12}
                appearance="bar"
                className="min-w-0 md:flex-1"
              />
              <div className="flex min-w-0 shrink-0 items-center justify-between gap-3 px-4 py-2.5 md:flex-col md:items-start md:justify-center md:gap-1">
                <span className="text-xs font-medium leading-4 text-muted-foreground">Rooms</span>
                <Stepper label="Rooms" value={rooms} min={1} max={8} onChange={setRooms} size="sm" />
              </div>
              <Button
                type="submit"
                variant="accent"
                size="lg"
                disabled={isPending}
                className="h-12 w-full shrink-0 md:h-14 md:w-auto"
              >
                {isPending ? 'Searching…' : 'Find stays'}
                <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
              </Button>
            </div>
            {hotelDateError && (
              <p id="home-hotel-dates-error" role="alert" className="px-1 pt-1 text-xs text-status-danger">
                {hotelDateError}
              </p>
            )}
          </form>
        </TabsContent>

        <TabsContent value="itineraries" forceMount className="data-[state=inactive]:hidden">
          <form
            onSubmit={submitItinerary}
            className="flex flex-col gap-2 rounded-2xl p-1 md:flex-row md:items-end md:gap-1"
          >
            <div className="flex min-w-0 flex-col gap-1.5 px-1 md:flex-1">
              <Label htmlFor="home-itinerary-q">Keyword or destination</Label>
              <Input
                id="home-itinerary-q"
                placeholder="Kyoto rail loop, Nile cruise, autumn museums..."
                value={itineraryQuery}
                onChange={(e) => setItineraryQuery(e.target.value)}
              />
            </div>
            <CountryPicker
              label="Country filter"
              value={itineraryCountry}
              onChange={setItineraryCountry}
              appearance="bar"
              placeholder="Any country"
              className="min-w-0 md:flex-1"
            />
            <Button
              type="submit"
              variant="accent"
              size="lg"
              disabled={isPending}
              className="h-12 w-full shrink-0 md:h-14 md:w-auto"
            >
              {isPending ? 'Exploring…' : 'Explore'}
              <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
