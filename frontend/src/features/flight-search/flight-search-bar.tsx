'use client';

import * as React from 'react';
import { format, startOfToday } from 'date-fns';
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs';
import {
  ArrowsLeftRightIcon,
  CalendarBlankIcon,
  MagnifyingGlassIcon,
  MinusIcon,
  PlusIcon,
} from '@phosphor-icons/react';
import type { AirportRow } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { KiboCalendar } from '@/components/kibo/calendar';
import { KiboCombobox, type ComboboxOption } from '@/components/kibo/combobox';
import { CABIN_CLASSES, FLIGHT_SORTS, type CabinClass, type FlightSearchInput } from './types';
import { cabinClassLabel } from './labels';

const searchParsers = {
  departureAirportId: parseAsString.withDefault(''),
  arrivalAirportId: parseAsString.withDefault(''),
  departureDate: parseAsString.withDefault(''),
  returnDate: parseAsString,
  adults: parseAsInteger.withDefault(1),
  children: parseAsInteger.withDefault(0),
  infants: parseAsInteger.withDefault(0),
  cabinClass: parseAsStringLiteral(CABIN_CLASSES),
  minPriceMinor: parseAsInteger,
  maxPriceMinor: parseAsInteger,
  sort: parseAsStringLiteral(FLIGHT_SORTS).withDefault('price'),
  page: parseAsInteger.withDefault(1),
  returnPage: parseAsInteger.withDefault(1),
};

const FALLBACK_AIRPORTS: AirportRow[] = [
  { _id: 'CAI', name: 'Cairo International', cityId: 'cairo', countryCode: 'EG', timeZone: 'Africa/Cairo' },
  { _id: 'LHR', name: 'London Heathrow', cityId: 'london', countryCode: 'GB', timeZone: 'Europe/London' },
  { _id: 'JFK', name: 'New York John F. Kennedy', cityId: 'new-york', countryCode: 'US', timeZone: 'America/New_York' },
  { _id: 'DXB', name: 'Dubai International', cityId: 'dubai', countryCode: 'AE', timeZone: 'Asia/Dubai' },
  { _id: 'CDG', name: 'Paris Charles de Gaulle', cityId: 'paris', countryCode: 'FR', timeZone: 'Europe/Paris' },
  { _id: 'HND', name: 'Tokyo Haneda', cityId: 'tokyo', countryCode: 'JP', timeZone: 'Asia/Tokyo' },
];

interface Draft {
  departureAirportId: string;
  arrivalAirportId: string;
  departureDate: string;
  returnDate: string;
  roundTrip: boolean;
  adults: number;
  children: number;
  infants: number;
  cabinClass: CabinClass | '';
}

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
      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">{value}</span>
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

export interface FlightSearchBarProps {
  airports: AirportRow[];
  initial: FlightSearchInput;
  className?: string;
}

/**
 * `FLT-11`, `FLT-12`, `FLT-15` — the URL-synced search form. Every submission
 * writes the canonical query through `nuqs` with `shallow: false`, so the SSR
 * results panel re-renders from the same params a bookmark would carry.
 */
export function FlightSearchBar({ airports, initial, className }: FlightSearchBarProps) {
  const [, setQuery] = useQueryStates(searchParsers, {
    shallow: false,
    history: 'push',
    scroll: false,
  });
  const idPrefix = React.useId();
  const today = React.useMemo(() => startOfToday(), []);
  const [isPending, startTransition] = React.useTransition();
  const [draft, setDraft] = React.useState<Draft>(() => ({
    departureAirportId: initial.departureAirportId,
    arrivalAirportId: initial.arrivalAirportId,
    departureDate: initial.departureDate,
    returnDate: initial.returnDate,
    roundTrip: Boolean(initial.returnDate),
    adults: initial.adults,
    children: initial.children,
    infants: initial.infants,
    cabinClass: initial.cabinClass,
  }));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [departureOpen, setDepartureOpen] = React.useState(false);
  const [returnOpen, setReturnOpen] = React.useState(false);
  const [swapTurns, setSwapTurns] = React.useState(0);

  const airportOptions = React.useMemo<ComboboxOption[]>(() => {
    const source = airports.length > 0 ? airports : FALLBACK_AIRPORTS;
    return source.map((airport) => ({
      value: airport._id,
      label: `${airport.name} (${airport._id})`,
      triggerCode: airport._id,
      triggerLabel: airport.name,
      meta: airport.timeZone,
      keywords: [airport._id, airport.name, airport.cityId, airport.countryCode],
    }));
  }, [airports]);

  const totalPassengers = draft.adults + draft.children + draft.infants;
  const remainingSeats = Math.max(0, 9 - draft.adults - draft.children);
  const selectedDeparture = parseIsoDate(draft.departureDate);
  const selectedReturn = parseIsoDate(draft.returnDate);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleSwap = () => {
    setDraft((current) => ({
      ...current,
      departureAirportId: current.arrivalAirportId,
      arrivalAirportId: current.departureAirportId,
    }));
    setSwapTurns((turns) => turns + 1);
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!draft.departureAirportId) next.departureAirportId = 'Choose a departure airport.';
    if (!draft.arrivalAirportId) next.arrivalAirportId = 'Choose an arrival airport.';
    if (
      draft.departureAirportId &&
      draft.arrivalAirportId &&
      draft.departureAirportId === draft.arrivalAirportId
    ) {
      next.arrivalAirportId = 'Arrival must differ from departure.';
    }
    if (!draft.departureDate) next.departureDate = 'Choose a departure date.';
    if (draft.roundTrip) {
      if (!draft.returnDate) next.returnDate = 'Choose a return date.';
      else if (draft.departureDate && draft.returnDate < draft.departureDate) {
        next.returnDate = 'Return must be on or after departure.';
      }
    }
    if (draft.infants > draft.adults) {
      next.infants = 'Each infant needs an adult.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    startTransition(() => {
      void setQuery({
        departureAirportId: draft.departureAirportId,
        arrivalAirportId: draft.arrivalAirportId,
        departureDate: draft.departureDate,
        returnDate: draft.roundTrip ? draft.returnDate || null : null,
        adults: draft.adults,
        children: draft.children,
        infants: draft.infants,
        cabinClass: draft.cabinClass || null,
        page: 1,
        returnPage: 1,
      });
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Flight search"
      className={cn(
        'rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5',
        className,
      )}
    >
      <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end lg:col-span-5">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-from`}>From</Label>
            {/* TODO(P3): swap both airport pickers to P3's <AirportCombobox /> once #265 merges. */}
            <KiboCombobox
              id={`${idPrefix}-from`}
              options={airportOptions}
              value={draft.departureAirportId}
              onChange={(value) => update('departureAirportId', value)}
              allowClear
              placeholder="Origin IATA"
              ariaLabel="Departure airport"
            />
            {errors.departureAirportId && (
              <p className="text-xs text-status-danger">{errors.departureAirportId}</p>
            )}
          </div>
          <div className="flex shrink-0 justify-end sm:justify-center sm:pb-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleSwap}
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
            <Label htmlFor={`${idPrefix}-to`}>To</Label>
            <KiboCombobox
              id={`${idPrefix}-to`}
              options={airportOptions}
              value={draft.arrivalAirportId}
              onChange={(value) => update('arrivalAirportId', value)}
              allowClear
              placeholder="Destination IATA"
              ariaLabel="Arrival airport"
            />
            {errors.arrivalAirportId && (
              <p className="text-xs text-status-danger">{errors.arrivalAirportId}</p>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
          <Label htmlFor={`${idPrefix}-date`}>Departure</Label>
          <Popover open={departureOpen} onOpenChange={setDepartureOpen}>
            <PopoverTrigger asChild>
              <Button
                id={`${idPrefix}-date`}
                type="button"
                variant="outline"
                aria-invalid={Boolean(errors.departureDate)}
                className={cn(
                  'w-full justify-start gap-2 border-input font-mono text-xs font-normal tabular-nums',
                  !selectedDeparture && 'text-muted-foreground',
                )}
              >
                <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-4 shrink-0 text-primary" />
                <span className="truncate">
                  {selectedDeparture ? format(selectedDeparture, 'MMM d, yyyy') : 'Pick date'}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start" aria-label="Choose departure date">
              <KiboCalendar
                mode="single"
                selected={selectedDeparture}
                defaultMonth={selectedDeparture}
                disabled={{ before: today }}
                className="border-0 bg-transparent"
                onSelect={(day) => {
                  if (!day) return;
                  const iso = formatIsoDate(day);
                  update('departureDate', iso);
                  if (draft.returnDate && draft.returnDate < iso) {
                    update('returnDate', iso);
                  }
                  setDepartureOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
          {errors.departureDate && (
            <p className="text-xs text-status-danger">{errors.departureDate}</p>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`${idPrefix}-return`}>Return</Label>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Switch
                checked={draft.roundTrip}
                onCheckedChange={(checked) => {
                  update('roundTrip', checked);
                  if (!checked) update('returnDate', '');
                }}
                aria-label="Round trip"
              />
              Round trip
            </label>
          </div>
          <Popover open={returnOpen} onOpenChange={setReturnOpen}>
            <PopoverTrigger asChild>
              <Button
                id={`${idPrefix}-return`}
                type="button"
                variant="outline"
                disabled={!draft.roundTrip}
                aria-invalid={Boolean(errors.returnDate)}
                className={cn(
                  'w-full justify-start gap-2 border-input font-mono text-xs font-normal tabular-nums',
                  !selectedReturn && 'text-muted-foreground',
                )}
              >
                <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-4 shrink-0 text-primary" />
                <span className="truncate">
                  {selectedReturn ? format(selectedReturn, 'MMM d, yyyy') : 'One way'}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start" aria-label="Choose return date">
              <KiboCalendar
                mode="single"
                selected={selectedReturn}
                defaultMonth={selectedReturn ?? selectedDeparture}
                disabled={{ before: selectedDeparture ?? today }}
                className="border-0 bg-transparent"
                onSelect={(day) => {
                  if (!day) return;
                  update('returnDate', formatIsoDate(day));
                  setReturnOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
          {errors.returnDate && (
            <p className="text-xs text-status-danger">{errors.returnDate}</p>
          )}
        </div>

        <div className="grid min-w-0 grid-cols-3 gap-2 lg:col-span-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span id={`${idPrefix}-adults-label`} className="text-sm font-medium leading-none text-foreground">
              Adults
            </span>
            <StepperControl
              id={`${idPrefix}-adults`}
              labelId={`${idPrefix}-adults-label`}
              label="Adults"
              value={draft.adults}
              min={1}
              max={9 - draft.children - draft.infants}
              onChange={(value) => {
                update('adults', value);
                if (draft.infants > value) update('infants', value);
              }}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span id={`${idPrefix}-children-label`} className="text-sm font-medium leading-none text-foreground">
              Children
            </span>
            <StepperControl
              id={`${idPrefix}-children`}
              labelId={`${idPrefix}-children-label`}
              label="Children"
              value={draft.children}
              min={0}
              max={Math.max(0, 9 - draft.adults - draft.infants)}
              onChange={(value) => update('children', value)}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span id={`${idPrefix}-infants-label`} className="text-sm font-medium leading-none text-foreground">
              Infants
            </span>
            <StepperControl
              id={`${idPrefix}-infants`}
              labelId={`${idPrefix}-infants-label`}
              label="Infants"
              value={draft.infants}
              min={0}
              max={Math.min(draft.adults, remainingSeats)}
              onChange={(value) => update('infants', value)}
            />
            {errors.infants && (
              <p className="text-xs text-status-danger">{errors.infants}</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor={`${idPrefix}-cabin`} className="text-xs text-muted-foreground">
              Cabin
            </Label>
            <Select
              value={draft.cabinClass || 'any'}
              onValueChange={(value) =>
                update('cabinClass', value === 'any' ? '' : (value as CabinClass))
              }
            >
              <SelectTrigger id={`${idPrefix}-cabin`} className="h-9 w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any cabin</SelectItem>
                {CABIN_CLASSES.map((cabin) => (
                  <SelectItem key={cabin} value={cabin}>
                    {cabinClassLabel(cabin)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            {totalPassengers} passenger{totalPassengers === 1 ? '' : 's'}
            {draft.infants > 0 && ' · infants pay 10% and take no seat'}
          </p>
        </div>

        <Button type="submit" variant="accent" disabled={isPending} className="w-full sm:w-auto">
          <MagnifyingGlassIcon aria-hidden="true" className="size-4" />
          {isPending ? 'Searching…' : 'Search flights'}
        </Button>
      </div>

      <div className="sr-only" aria-live="polite">
        {errors.arrivalAirportId ||
          errors.departureDate ||
          errors.returnDate ||
          errors.infants ||
          ''}
      </div>
    </form>
  );
}

export { searchParsers };
