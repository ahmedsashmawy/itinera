'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { format, startOfToday } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import NumberFlow from '@number-flow/react';
import {
  AirplaneTiltIcon,
  ArrowRightIcon,
  ArrowsLeftRightIcon,
  BuildingsIcon,
  CalendarBlankIcon,
  MinusIcon,
  PlusIcon,
} from '@phosphor-icons/react';
import { CompassIcon as SnapCompassIcon } from '@/components/icons/compass-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { KiboCalendar } from '@/components/kibo/calendar';
import { KiboCombobox, type ComboboxOption } from '@/components/kibo/combobox';
import { SlidingPill } from '@/components/shared/motion-primitives';
import type { AirportRow, CityRow, CountryRow } from '@/lib/api/types';
import { cn } from '@/lib/utils';

type SearchTab = 'flights' | 'hotels' | 'itineraries';

const DEFAULT_AIRPORTS: ComboboxOption[] = [
  {
    value: 'CAI',
    label: 'Cairo International (CAI)',
    triggerCode: 'CAI',
    triggerLabel: 'Cairo International',
    meta: 'Africa/Cairo',
  },
  {
    value: 'LHR',
    label: 'London Heathrow (LHR)',
    triggerCode: 'LHR',
    triggerLabel: 'London Heathrow',
    meta: 'Europe/London',
  },
  {
    value: 'JFK',
    label: 'New York JFK (JFK)',
    triggerCode: 'JFK',
    triggerLabel: 'New York JFK',
    meta: 'America/New_York',
  },
  {
    value: 'DXB',
    label: 'Dubai International (DXB)',
    triggerCode: 'DXB',
    triggerLabel: 'Dubai International',
    meta: 'Asia/Dubai',
  },
  {
    value: 'CDG',
    label: 'Paris Charles de Gaulle (CDG)',
    triggerCode: 'CDG',
    triggerLabel: 'Paris Charles de Gaulle',
    meta: 'Europe/Paris',
  },
  {
    value: 'HND',
    label: 'Tokyo Haneda (HND)',
    triggerCode: 'HND',
    triggerLabel: 'Tokyo Haneda',
    meta: 'Asia/Tokyo',
  },
];

function parseIsoDate(iso: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatIsoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function StepperControl({
  id,
  labelId,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  labelId: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div
      id={id}
      role="group"
      aria-labelledby={labelId}
      data-value={value}
      className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-card px-0.5 shadow-2xs"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Decrease ${label.toLowerCase()}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="relative size-9 rounded-sm before:absolute before:-inset-1 before:content-['']"
      >
        <MinusIcon aria-hidden="true" className="size-3.5" />
      </Button>
      <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
        <NumberFlow value={value} format={{ useGrouping: false }} />
      </span>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {value} {label.toLowerCase()}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Increase ${label.toLowerCase()}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="relative size-9 rounded-sm before:absolute before:-inset-1 before:content-['']"
      >
        <PlusIcon aria-hidden="true" className="size-3.5" />
      </Button>
    </div>
  );
}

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
  const [isPending, startTransition] = React.useTransition();
  const [activeTab, setActiveTab] = React.useState<SearchTab>('flights');
  const [swapTurns, setSwapTurns] = React.useState(0);
  const today = React.useMemo(() => startOfToday(), []);

  const [from, setFrom] = React.useState('CAI');
  const [to, setTo] = React.useState('JFK');
  const [departureDate, setDepartureDate] = React.useState(defaultDepartureDate);
  const [flightDateOpen, setFlightDateOpen] = React.useState(false);
  const [adults, setAdults] = React.useState(1);

  const [cityId, setCityId] = React.useState(cities[0]?._id ?? 'cairo');
  const [checkIn, setCheckIn] = React.useState(defaultCheckIn);
  const [checkOut, setCheckOut] = React.useState(defaultCheckOut);
  const [hotelDatesOpen, setHotelDatesOpen] = React.useState(false);
  const [hotelDateError, setHotelDateError] = React.useState<string | null>(null);
  const [guests, setGuests] = React.useState(2);

  const [itineraryQuery, setItineraryQuery] = React.useState('');
  const [itineraryCountry, setItineraryCountry] = React.useState('');
  const {
    ref: compassRef,
    start: spinCompass,
    triggerProps: compassTriggerProps,
  } = useIconTrigger();

  const airportOptions = React.useMemo<ComboboxOption[]>(() => {
    if (airports.length > 0) {
      return airports.map((a) => ({
        value: a._id,
        label: `${a.name} (${a._id})`,
        triggerCode: a._id,
        triggerLabel: a.name,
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

  const selectedDepartureDate = parseIsoDate(departureDate);
  const selectedRange: DateRange = {
    from: parseIsoDate(checkIn),
    to: parseIsoDate(checkOut),
  };

  const handleSwapAirports = () => {
    setFrom(to);
    setTo(from);
    setSwapTurns((t) => t + 1);
  };

  const submitFlight = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from) params.set('departureAirportId', from);
    if (to) params.set('arrivalAirportId', to);
    if (departureDate) params.set('departureDate', departureDate);
    params.set('adults', String(adults));
    startTransition(() => {
      router.push(`/flights?${params.toString()}`);
    });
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
    params.set('guests', String(guests));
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
    <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-dock)] sm:p-6">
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
        <TabsList className="isolate grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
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
            className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
          >
              <div className="flex min-w-0 flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-end lg:col-span-6">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Label htmlFor="home-flight-from">Departure airport</Label>
                  <KiboCombobox
                    id="home-flight-from"
                    options={airportOptions}
                    value={from}
                    onChange={setFrom}
                    allowClear
                    placeholder="Origin IATA"
                    ariaLabel="Departure airport"
                  />
                </div>
                <div className="flex shrink-0 justify-end sm:justify-center">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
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
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Label htmlFor="home-flight-to">Arrival airport</Label>
                  <KiboCombobox
                    id="home-flight-to"
                    options={airportOptions}
                    value={to}
                    onChange={setTo}
                    allowClear
                    placeholder="Destination IATA"
                    ariaLabel="Arrival airport"
                  />
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
                <Label htmlFor="home-flight-date">Departure date</Label>
                <Popover open={flightDateOpen} onOpenChange={setFlightDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="home-flight-date"
                      type="button"
                      variant="outline"
                      className={cn(
                        'w-full justify-start gap-2 border-input font-mono text-xs font-normal tabular-nums',
                        !selectedDepartureDate && 'text-muted-foreground',
                      )}
                    >
                      <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-4 shrink-0 text-primary" />
                      <span className="truncate">
                        {selectedDepartureDate
                          ? format(selectedDepartureDate, 'MMM d, yyyy')
                          : 'Pick date'}
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-auto p-0"
                    align="start"
                    aria-label="Choose departure date"
                  >
                    <KiboCalendar
                      mode="single"
                      selected={selectedDepartureDate}
                      defaultMonth={selectedDepartureDate}
                      disabled={{ before: today }}
                      className="border-0 bg-transparent"
                      onSelect={(day) => {
                        if (day) {
                          setDepartureDate(formatIsoDate(day));
                          setFlightDateOpen(false);
                        }
                      }}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
                <span id="home-flight-adults-label" className="text-sm font-medium leading-none text-foreground">
                  Adults
                </span>
                <StepperControl
                  id="home-flight-adults"
                  labelId="home-flight-adults-label"
                  label="Adults"
                  value={adults}
                  min={1}
                  max={9}
                  onChange={setAdults}
                />
              </div>

              <div className="min-w-0 sm:col-span-2 lg:col-span-2">
                <Button type="submit" variant="accent" className="w-full" disabled={isPending}>
                  {isPending ? 'Searching…' : 'Search flights'}
                  <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
                </Button>
              </div>
            </form>
        </TabsContent>

        <TabsContent value="hotels" forceMount className="data-[state=inactive]:hidden">
          <form
            onSubmit={submitHotel}
            className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
          >
              <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-4">
                <Label htmlFor="home-hotel-city">Destination city</Label>
                <KiboCombobox
                  id="home-hotel-city"
                  options={cityOptions}
                  value={cityId}
                  onChange={setCityId}
                  allowClear
                  placeholder="Choose a city"
                  ariaLabel="Destination city"
                />
              </div>

              <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-4">
                <Label htmlFor="home-hotel-dates">Check-in &amp; check-out</Label>
                <Popover open={hotelDatesOpen} onOpenChange={setHotelDatesOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="home-hotel-dates"
                      type="button"
                      variant="outline"
                      aria-invalid={Boolean(hotelDateError)}
                      aria-describedby={hotelDateError ? 'home-hotel-dates-error' : undefined}
                      className={cn(
                        'w-full justify-start gap-2 border-input font-mono text-xs font-normal tabular-nums',
                        !selectedRange.from && 'text-muted-foreground',
                      )}
                    >
                      <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-4 shrink-0 text-primary" />
                      <span className="truncate">
                        {selectedRange.from && selectedRange.to
                          ? `${format(selectedRange.from, 'MMM d')} – ${format(selectedRange.to, 'MMM d, yyyy')}`
                          : selectedRange.from
                            ? `${format(selectedRange.from, 'MMM d, yyyy')} – Check-out`
                            : 'Select stay dates'}
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-auto p-0"
                    align="start"
                    aria-label="Choose check-in and check-out dates"
                  >
                    <KiboCalendar
                      mode="range"
                      resetOnSelect
                      min={1}
                      selected={selectedRange}
                      defaultMonth={selectedRange.from}
                      disabled={{ before: today }}
                      className="border-0 bg-transparent"
                      onSelect={(range) => {
                        setHotelDateError(null);
                        if (!range?.from) {
                          setCheckIn('');
                          setCheckOut('');
                          return;
                        }
                        const nextCheckIn = formatIsoDate(range.from);
                        setCheckIn(nextCheckIn);
                        if (!range.to) {
                          setCheckOut('');
                          return;
                        }
                        const nextCheckOut = formatIsoDate(range.to);
                        setCheckOut(nextCheckOut);
                        if (range.to.getTime() > range.from.getTime()) {
                          setHotelDatesOpen(false);
                        }
                      }}
                    />
                  </PopoverContent>
                </Popover>
                {hotelDateError && (
                  <p id="home-hotel-dates-error" className="text-xs text-status-danger">
                    {hotelDateError}
                  </p>
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
                <span id="home-hotel-guests-label" className="text-sm font-medium leading-none text-foreground">
                  Guests
                </span>
                <StepperControl
                  id="home-hotel-guests"
                  labelId="home-hotel-guests-label"
                  label="Guests"
                  value={guests}
                  min={1}
                  max={12}
                  onChange={setGuests}
                />
              </div>

              <div className="min-w-0 sm:col-span-2 lg:col-span-2">
                <Button type="submit" variant="accent" className="w-full" disabled={isPending}>
                  {isPending ? 'Searching…' : 'Find stays'}
                  <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
                </Button>
              </div>
            </form>
        </TabsContent>

        <TabsContent value="itineraries" forceMount className="data-[state=inactive]:hidden">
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
                <Label htmlFor="home-itinerary-country">Country filter</Label>
                <KiboCombobox
                  id="home-itinerary-country"
                  options={countryOptions}
                  value={itineraryCountry}
                  onChange={setItineraryCountry}
                  allowClear
                  placeholder="Any country"
                  ariaLabel="Country filter"
                />
              </div>
              <div className="min-w-0 sm:col-span-2 lg:col-span-2">
                <Button type="submit" variant="accent" className="w-full" disabled={isPending}>
                  {isPending ? 'Exploring…' : 'Explore'}
                  <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
                </Button>
              </div>
            </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
