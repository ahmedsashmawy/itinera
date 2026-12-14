'use client';

import * as React from 'react';
import {
  parseAsInteger,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs';
import {
  ListFilter as FunnelSimpleIcon,
  CircleX as XCircleIcon,
  X as XIcon,
} from 'lucide-react';
import { currencyExponent, PLATFORM_CURRENCY, toMinorUnits } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { FLIGHT_SORTS, type FlightSearchInput, type FlightSort } from './types';

const CURRENCY = PLATFORM_CURRENCY;

/** Coarse upper bound for the slider when no price filter is applied yet. */
const DEFAULT_PRICE_CEILING = 1000;

const SORT_LABELS: Record<FlightSort, string> = {
  price: 'Lowest price',
  duration: 'Shortest duration',
  departure: 'Earliest departure',
};

function toMajorInput(minor: number | null): string {
  if (minor === null) return '';
  const major = minor / 10 ** currencyExponent(CURRENCY);
  return Number.isInteger(major) ? String(major) : major.toFixed(2);
}

/** Draft strings are authoritative; the slider mirrors them as numeric thumbs. */
function draftToNumber(draft: string): number | null {
  if (draft.trim() === '') return null;
  const value = Number(draft);
  return Number.isFinite(value) ? value : null;
}

export interface FlightFiltersProps {
  initial: FlightSearchInput;
  className?: string;
}

/**
 * `FLT-15`: inclusive price bounds and the three allowed sorts. Changes go
 * straight to the URL through `nuqs` so the SSR results update in place.
 */
export function FlightFilters({ initial, className }: FlightFiltersProps) {
  const [, setQuery] = useQueryStates(
    {
      sort: parseAsStringLiteral(FLIGHT_SORTS).withDefault('price'),
      minPriceMinor: parseAsInteger,
      maxPriceMinor: parseAsInteger,
      page: parseAsInteger.withDefault(1),
      returnPage: parseAsInteger.withDefault(1),
    },
    { shallow: false, history: 'push', scroll: false },
  );
  const [minDraft, setMinDraft] = React.useState(() => toMajorInput(initial.minPriceMinor));
  const [maxDraft, setMaxDraft] = React.useState(() => toMajorInput(initial.maxPriceMinor));
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const applyPrices = () => {
    const min = minDraft.trim() === '' ? null : Number(minDraft);
    const max = maxDraft.trim() === '' ? null : Number(maxDraft);

    if (min !== null && (!Number.isFinite(min) || min < 0)) {
      setError('Enter a valid minimum price.');
      return;
    }
    if (max !== null && (!Number.isFinite(max) || max < 0)) {
      setError('Enter a valid maximum price.');
      return;
    }

    const minMinor = min === null ? null : toMinorUnits(min, CURRENCY);
    const maxMinor = max === null ? null : toMinorUnits(max, CURRENCY);
    if (minMinor !== null && maxMinor !== null && minMinor > maxMinor) {
      setError('The minimum price cannot be greater than the maximum price.');
      return;
    }

    setError(null);
    startTransition(() => {
      void setQuery({
        minPriceMinor: minMinor,
        maxPriceMinor: maxMinor,
        page: 1,
        returnPage: 1,
      });
    });
  };

  const clearPrices = () => {
    setMinDraft('');
    setMaxDraft('');
    setError(null);
    startTransition(() => {
      void setQuery({
        minPriceMinor: null,
        maxPriceMinor: null,
        page: 1,
        returnPage: 1,
      });
    });
  };

  const hasPrice = initial.minPriceMinor !== null || initial.maxPriceMinor !== null;

  // The ceiling is derived from the applied URL state, not the drafts, so it
  // stays stable while dragging and still accommodates a persisted large bound.
  const divisor = 10 ** currencyExponent(CURRENCY);
  const priceCeiling = Math.max(
    DEFAULT_PRICE_CEILING,
    Math.ceil((initial.minPriceMinor ?? 0) / divisor),
    Math.ceil((initial.maxPriceMinor ?? 0) / divisor),
  );
  const clampToCeiling = (value: number) => Math.min(Math.max(value, 0), priceCeiling);
  const sliderLow = clampToCeiling(draftToNumber(minDraft) ?? 0);
  const sliderHigh = Math.max(clampToCeiling(draftToNumber(maxDraft) ?? priceCeiling), sliderLow);
  const sliderValue = [sliderLow, sliderHigh];

  return (
    <section
      aria-label="Filter and sort flights"
      className={cn(
        'flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)]',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <FunnelSimpleIcon aria-hidden="true" className="size-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Refine results</h2>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="flight-sort" className="text-xs text-muted-foreground">
          Sort by
        </Label>
        <Select
          value={initial.sort}
          onValueChange={(value) => {
            startTransition(() => {
              void setQuery({
                sort: value as FlightSort,
                page: 1,
                returnPage: 1,
              });
            });
          }}
        >
          <SelectTrigger id="flight-sort" className="h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FLIGHT_SORTS.map((sort) => (
              <SelectItem key={sort} value={sort}>
                {SORT_LABELS[sort]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <span className="text-xs font-medium text-muted-foreground">
          Price range ({CURRENCY})
        </span>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="flight-min-price" className="text-xs text-muted-foreground">
              Minimum
            </Label>
            <Input
              id="flight-min-price"
              type="number"
              inputMode="decimal"
              min={0}
              step="1"
              placeholder="0"
              value={minDraft}
              aria-invalid={Boolean(error)}
              onChange={(event) => setMinDraft(event.target.value)}
              className="h-10 font-mono text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="flight-max-price" className="text-xs text-muted-foreground">
              Maximum
            </Label>
            <Input
              id="flight-max-price"
              type="number"
              inputMode="decimal"
              min={0}
              step="1"
              placeholder="Any"
              value={maxDraft}
              aria-invalid={Boolean(error)}
              onChange={(event) => setMaxDraft(event.target.value)}
              className="h-10 font-mono text-sm tabular-nums"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1 pt-1">
          <Slider
            value={sliderValue}
            onValueChange={([low, high]) => {
              setMinDraft(String(low));
              setMaxDraft(String(high));
              setError(null);
            }}
            min={0}
            max={priceCeiling}
            step={1}
            aria-label="Price range"
            className="py-2"
          />
          <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
            <span>0</span>
            <span>{priceCeiling}+</span>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-xs text-status-danger">
            {error}
          </p>
        )}
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={applyPrices} disabled={isPending}>
            Apply
          </Button>
          {hasPrice && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearPrices}
              disabled={isPending}
              className="gap-1 text-muted-foreground"
            >
              <XCircleIcon aria-hidden="true" className="size-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <p className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
        Infants pay 10% of the cabin fare and occupy no seat. Prices are per passenger in{' '}
        {CURRENCY}.
      </p>
    </section>
  );
}

/**
 * Mobile-only entry point for the same filters. `flights/page.tsx` is a Server
 * Component, so it renders this client wrapper; Vaul only mounts the drawer
 * content while open, which gives each open a fresh `FlightFilters` seeded from
 * the current URL state.
 */
export function FlightFiltersDrawer({ initial }: { initial: FlightSearchInput }) {
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="w-full justify-center gap-2">
          <FunnelSimpleIcon aria-hidden="true" className="size-4 text-primary" />
          Filters
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="flex flex-row items-center justify-between">
          <DrawerTitle>Filter and sort flights</DrawerTitle>
          <DrawerClose
            aria-label="Close filters"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </DrawerClose>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pb-6">
          <FlightFilters initial={initial} className="border-0 shadow-none" />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
