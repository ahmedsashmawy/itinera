'use client';

import * as React from 'react';
import { format, startOfToday } from 'date-fns';
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs';
import { ArrowsLeftRightIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';
import type { AirportRow } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { AirportPicker } from '@/components/pickers/airport-picker';
import { DateRangePicker, type DateRangeValue } from '@/components/pickers/date-range-picker';
import { TravellersPicker, type TravellersValue } from '@/components/pickers/travellers-picker';
import { CABIN_CLASSES, FLIGHT_SORTS, type CabinClass, type FlightSearchInput } from './types';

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

function formatIsoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export interface FlightSearchBarProps {
  /**
   * Reference airports. The shared pickers hydrate/fetch the `['reference',
   * 'airports']` cache themselves, so this is kept only for API compatibility
   * with the flights page that still passes it.
   */
  airports: AirportRow[];
  initial: FlightSearchInput;
  className?: string;
}

/**
 * `FLT-11`, `FLT-12`, `FLT-15` — the URL-synced search form. Every submission
 * writes the canonical query through `nuqs` with `shallow: false`, so the SSR
 * results panel re-renders from the same params a bookmark would carry.
 *
 * The controls are the shared `AirportPicker` / `DateRangePicker` /
 * `TravellersPicker`; picking an origin chains the destination open, and
 * picking a destination chains the dates open.
 */
export function FlightSearchBar({ initial, className }: FlightSearchBarProps) {
  const [, setQuery] = useQueryStates(searchParsers, {
    shallow: false,
    history: 'push',
    scroll: false,
  });
  const idPrefix = React.useId();
  const today = React.useMemo(() => startOfToday(), []);
  const minDate = React.useMemo(() => formatIsoDate(today), [today]);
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
  const [arrivalOpen, setArrivalOpen] = React.useState(false);
  const [datesOpen, setDatesOpen] = React.useState(false);
  const [swapTurns, setSwapTurns] = React.useState(0);


  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const clearErrors = (keys: ReadonlyArray<string>) => {
    setErrors((current) => {
      let changed = false;
      const next = { ...current };
      for (const key of keys) {
        if (next[key]) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : current;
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

  const handleDepartureChange = (iata: string) => {
    update('departureAirportId', iata);
    // Chain: origin chosen -> open the destination picker.
    setArrivalOpen(true);
  };

  const handleArrivalChange = (iata: string) => {
    update('arrivalAirportId', iata);
    // Chain: destination chosen -> open the dates.
    setDatesOpen(true);
  };

  const handleDatesChange = (next: DateRangeValue) => {
    setDraft((current) => ({
      ...current,
      departureDate: next.from ?? '',
      returnDate: current.roundTrip ? next.to ?? '' : '',
    }));
    clearErrors(['departureDate', 'returnDate']);
  };

  const handleTravellersChange = (next: TravellersValue) => {
    setDraft((current) => {
      // The picker always carries a concrete cabin; keep the "any" (`''`) value
      // unless the traveller actually changed the cabin.
      const currentCabin = current.cabinClass || 'economy';
      return {
        ...current,
        adults: next.adults,
        children: next.children,
        infants: next.infants,
        cabinClass: next.cabin === currentCabin ? current.cabinClass : next.cabin,
      };
    });
    clearErrors(['infants']);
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

  const fromErrorId = `${idPrefix}-from-error`;
  const toErrorId = `${idPrefix}-to-error`;
  const datesErrorId = `${idPrefix}-dates-error`;
  const travellersErrorId = `${idPrefix}-travellers-error`;
  const dateErrors = [errors.departureDate, errors.returnDate].filter(Boolean).join(' ');

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Flight search"
      className={cn(
        'rounded-2xl border border-border bg-card p-2 shadow-[var(--shadow-pop)]',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-2">
        <div className="flex items-center gap-2">
          <Switch
            id={`${idPrefix}-round-trip`}
            checked={draft.roundTrip}
            onCheckedChange={(checked) => {
              update('roundTrip', checked);
              if (!checked) update('returnDate', '');
            }}
            aria-label="Round trip"
          />
          <span className="text-xs font-medium text-muted-foreground">
            {draft.roundTrip ? 'Round trip' : 'One way'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-[minmax(0,1.4fr)_auto_minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0 lg:min-w-[9rem]">
          <AirportPicker
            id={`${idPrefix}-from`}
            label="From"
            direction="from"
            appearance="bar"
            value={draft.departureAirportId}
            onChange={handleDepartureChange}
            open={departureOpen}
            onOpenChange={setDepartureOpen}
            exclude={draft.arrivalAirportId}
            invalid={Boolean(errors.departureAirportId)}
            describedBy={errors.departureAirportId ? fromErrorId : undefined}
          />
          {errors.departureAirportId ? (
            <p id={fromErrorId} className="px-4 pb-1 text-xs text-status-danger">
              {errors.departureAirportId}
            </p>
          ) : null}
        </div>

        {/* Phones: the swap button straddles the From/To seam on the right. */}
        <div className="relative z-10 -my-7 flex items-center justify-end pr-3 lg:my-0 lg:justify-center lg:pr-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleSwap}
                aria-label="Swap departure and arrival airports"
                className="size-11 shrink-0 rounded-full bg-card"
              >
                <span
                  style={{ transform: `rotate(${swapTurns * 180}deg)` }}
                  className="inline-flex items-center justify-center transition-transform duration-300 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none"
                >
                  <ArrowsLeftRightIcon aria-hidden="true" className="size-4 max-md:rotate-90" />
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Swap origin &amp; destination</TooltipContent>
          </Tooltip>
        </div>

        <div className="min-w-0 lg:min-w-[9rem]">
          <AirportPicker
            id={`${idPrefix}-to`}
            label="To"
            direction="to"
            appearance="bar"
            value={draft.arrivalAirportId}
            onChange={handleArrivalChange}
            open={arrivalOpen}
            onOpenChange={setArrivalOpen}
            exclude={draft.departureAirportId}
            invalid={Boolean(errors.arrivalAirportId)}
            describedBy={errors.arrivalAirportId ? toErrorId : undefined}
          />
          {errors.arrivalAirportId ? (
            <p id={toErrorId} className="px-4 pb-1 text-xs text-status-danger">
              {errors.arrivalAirportId}
            </p>
          ) : null}
        </div>

        <div className="min-w-0 lg:min-w-[9rem]">
          <DateRangePicker
            label="Dates"
            startLabel="Depart"
            endLabel="Return"
            mode={draft.roundTrip ? 'range' : 'single'}
            value={{
              from: draft.departureDate || undefined,
              to: draft.returnDate || undefined,
            }}
            onChange={handleDatesChange}
            minDate={minDate}
            appearance="bar"
            open={datesOpen}
            onOpenChange={setDatesOpen}
            invalid={Boolean(errors.departureDate || errors.returnDate)}
            describedBy={errors.departureDate || errors.returnDate ? datesErrorId : undefined}
            nightsLabel="days"
          />
          {dateErrors ? (
            <p id={datesErrorId} className="px-4 pb-1 text-xs text-status-danger">
              {dateErrors}
            </p>
          ) : null}
        </div>

        <div className="min-w-0 lg:min-w-[9rem]">
          <TravellersPicker
            value={{
              adults: draft.adults,
              children: draft.children,
              infants: draft.infants,
              cabin: draft.cabinClass || 'economy',
            }}
            onChange={handleTravellersChange}
            appearance="bar"
            showCabin
            invalid={Boolean(errors.infants)}
            describedBy={errors.infants ? travellersErrorId : undefined}
          />
          {errors.infants ? (
            <p id={travellersErrorId} className="px-1 pt-1 text-xs text-status-danger">
              {errors.infants}
            </p>
          ) : null}
        </div>

        <div className="flex items-center">
          <Button
            type="submit"
            variant="accent"
            size="lg"
            disabled={isPending}
            className="w-full md:w-auto"
          >
            <MagnifyingGlassIcon aria-hidden="true" className="size-4" />
            {isPending ? 'Searching…' : 'Search flights'}
          </Button>
        </div>
      </div>

      <div className="sr-only" aria-live="polite">
        {errors.departureAirportId ||
          errors.arrivalAirportId ||
          dateErrors ||
          errors.infants ||
          ''}
      </div>
    </form>
  );
}

export { searchParsers };
