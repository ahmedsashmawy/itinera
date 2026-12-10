'use client';

import * as React from 'react';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryStates } from 'nuqs';
import { format, startOfToday } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import {
  CalendarBlankIcon,
  FadersHorizontalIcon,
  MagnifyingGlassIcon,
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { KiboCalendar } from '@/components/kibo/calendar';
import { CitySelect, CountrySelect } from '@/components/shared/reference-selects';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import type { CityRow, CountryRow } from '@/lib/api/types';
import { currencyExponent, toMinorUnits } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import { CountStepper } from './count-stepper';
import {
  MAX_GUESTS,
  MAX_ROOMS,
  PLATFORM_CURRENCY,
  parseIsoDate,
  toIsoDate,
  validateHotelSearch,
  type HotelSearchCriteria,
  type HotelSearchField,
} from './hotel-search-query';
import { hotelSearchParsers, type HotelSort, type SortOrder } from './search-params';

const SORT_OPTIONS = [
  { value: 'price-asc', label: 'Lowest price first' },
  { value: 'price-desc', label: 'Highest price first' },
  { value: 'rating-desc', label: 'Highest rated first' },
  { value: 'rating-asc', label: 'Lowest rated first' },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]['value'];

const RATING_OPTIONS = [
  { value: 'any', label: 'Any rating' },
  { value: '5', label: '5 stars' },
  { value: '4', label: '4+ stars' },
  { value: '3', label: '3+ stars' },
  { value: '2', label: '2+ stars' },
  { value: '1', label: '1+ stars' },
] as const;

const PRICE_PATTERN = /^\d+(\.\d+)?$/;

interface SearchFormValues {
  countryCode: string;
  cityId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
  minPrice: string;
  maxPrice: string;
  minRating: string;
  sortKey: SortKey;
}

/** Form field that shows each validation rule's message. */
const FIELD_FOR_RULE: Record<HotelSearchField, keyof SearchFormValues> = {
  location: 'countryCode',
  checkIn: 'checkIn',
  checkOut: 'checkOut',
  guests: 'guests',
  rooms: 'rooms',
  minPriceMinor: 'minPrice',
  maxPriceMinor: 'maxPrice',
  minRating: 'minRating',
};

/** Element each error-summary link moves focus to. */
const SUMMARY_TARGETS: Partial<Record<keyof SearchFormValues, FormErrorSummaryItem>> = {
  countryCode: { fieldId: 'hotel-search-location', label: 'destination' },
  checkIn: { fieldId: 'hotel-search-dates', label: 'stay dates' },
  checkOut: { fieldId: 'hotel-search-dates', label: 'stay dates' },
  guests: { fieldId: 'hotel-search-guests', label: 'guests' },
  rooms: { fieldId: 'hotel-search-rooms', label: 'rooms' },
  minPrice: { fieldId: 'hotel-search-min-price', label: 'minimum price' },
  maxPrice: { fieldId: 'hotel-search-max-price', label: 'maximum price' },
  minRating: { fieldId: 'hotel-search-rating', label: 'minimum rating' },
};

function priceToMinor(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return toMinorUnits(Number(trimmed), PLATFORM_CURRENCY);
}

function minorToPrice(value: number | null): string {
  if (value === null) return '';
  return String(value / 10 ** currencyExponent(PLATFORM_CURRENCY));
}

function sortKeyFrom(sort: HotelSort | null, order: SortOrder | null): SortKey {
  const resolvedSort = sort ?? 'price';
  const resolvedOrder = order ?? (resolvedSort === 'price' ? 'asc' : 'desc');
  return `${resolvedSort}-${resolvedOrder}` as SortKey;
}

function sortFromKey(key: SortKey): { sort: HotelSort | null; order: SortOrder | null } {
  // The backend default (price, cheapest first) stays out of the URL.
  if (key === 'price-asc') return { sort: null, order: null };
  const [sort, order] = key.split('-') as [HotelSort, SortOrder];
  return { sort, order };
}

function toCriteria(values: SearchFormValues): HotelSearchCriteria {
  const { sort, order } = sortFromKey(values.sortKey);
  return {
    cityId: values.cityId || null,
    countryCode: values.countryCode || null,
    checkIn: values.checkIn || null,
    checkOut: values.checkOut || null,
    guests: values.guests,
    rooms: values.rooms,
    minPriceMinor: priceToMinor(values.minPrice),
    maxPriceMinor: priceToMinor(values.maxPrice),
    minRating: values.minRating === 'any' ? null : Number(values.minRating),
    sort,
    order,
    page: 1,
  };
}

function buildSchema(today: string) {
  return z
    .object({
      countryCode: z.string(),
      cityId: z.string(),
      checkIn: z.string(),
      checkOut: z.string(),
      guests: z.number(),
      rooms: z.number(),
      minPrice: z.string(),
      maxPrice: z.string(),
      minRating: z.string(),
      sortKey: z.enum(['price-asc', 'price-desc', 'rating-desc', 'rating-asc']),
    })
    .superRefine((values, ctx) => {
      const badPrice = (field: 'minPrice' | 'maxPrice') => {
        const raw = values[field].trim();
        if (raw && !PRICE_PATTERN.test(raw)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'Enter a price in dollars, e.g. 120.' });
          return true;
        }
        return false;
      };
      const minBad = badPrice('minPrice');
      const maxBad = badPrice('maxPrice');

      const errors = validateHotelSearch(toCriteria(values), today);
      for (const [rule, message] of Object.entries(errors) as Array<[HotelSearchField, string]>) {
        const field = FIELD_FOR_RULE[rule];
        if ((field === 'minPrice' && minBad) || (field === 'maxPrice' && maxBad)) continue;
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
      }
    });
}

function summaryItems(errors: FieldErrors<SearchFormValues>): FormErrorSummaryItem[] {
  const seen = new Set<string>();
  const items: FormErrorSummaryItem[] = [];
  for (const key of Object.keys(errors) as Array<keyof SearchFormValues>) {
    const target = SUMMARY_TARGETS[key];
    if (target && !seen.has(target.fieldId)) {
      seen.add(target.fieldId);
      items.push(target);
    }
  }
  return items;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs leading-snug text-status-danger">
      {message}
    </p>
  );
}

export interface HotelSearchFormProps {
  initial: HotelSearchCriteria;
  countries: CountryRow[];
  cities: CityRow[];
}

/**
 * HTL-11 / HTL-12 search controls. Validates inline (no request for a missing
 * place, bad dates or min price above max), then writes the criteria to the URL
 * so the Server Component page re-renders the results (`shallow: false`).
 */
export function HotelSearchForm({ initial, countries, cities }: HotelSearchFormProps) {
  const [isPending, startTransition] = React.useTransition();
  const [, setSearchParams] = useQueryStates(hotelSearchParsers, {
    shallow: false,
    history: 'push',
    scroll: false,
    startTransition,
  });
  const [today] = React.useState(() => toIsoDate(startOfToday()));
  const schema = React.useMemo(() => buildSchema(today), [today]);
  const [datesOpen, setDatesOpen] = React.useState(false);

  const hasFilters =
    initial.minPriceMinor !== null ||
    initial.maxPriceMinor !== null ||
    initial.minRating !== null ||
    initial.sort !== null;
  const [filtersOpen, setFiltersOpen] = React.useState(hasFilters);

  const form = useForm<SearchFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      // A city-only deep link (home quick search) still shows its country.
      countryCode:
        initial.countryCode ??
        cities.find((city) => city._id === initial.cityId)?.countryCode.toUpperCase() ??
        '',
      cityId: initial.cityId ?? '',
      checkIn: initial.checkIn ?? '',
      checkOut: initial.checkOut ?? '',
      guests: initial.guests,
      rooms: initial.rooms,
      minPrice: minorToPrice(initial.minPriceMinor),
      maxPrice: minorToPrice(initial.maxPriceMinor),
      minRating: initial.minRating ? String(initial.minRating) : 'any',
      sortKey: sortKeyFrom(initial.sort, initial.order),
    },
  });
  const { control, formState, handleSubmit, setValue, clearErrors } = form;
  const { errors, submitCount } = formState;

  const [countryCode, checkIn, checkOut] = useWatch({
    control,
    name: ['countryCode', 'checkIn', 'checkOut'],
  });
  const selectedRange: DateRange = { from: parseIsoDate(checkIn), to: parseIsoDate(checkOut) };

  const filterErrorShown = Boolean(errors.minPrice || errors.maxPrice || errors.minRating);
  const showFilters = filtersOpen || filterErrorShown;
  const dateError = errors.checkIn?.message ?? errors.checkOut?.message;

  const onSubmit = (values: SearchFormValues) => {
    const criteria = toCriteria(values);
    void setSearchParams({
      cityId: criteria.cityId,
      countryCode: criteria.countryCode,
      checkIn: criteria.checkIn,
      checkOut: criteria.checkOut,
      guests: criteria.guests,
      rooms: criteria.rooms,
      minPriceMinor: criteria.minPriceMinor,
      maxPriceMinor: criteria.maxPriceMinor,
      minRating: criteria.minRating,
      sort: criteria.sort,
      order: criteria.order,
      page: null,
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label="Search hotels"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5"
    >
      <FormErrorSummary errors={summaryItems(errors)} submitCount={submitCount} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-start">
        <fieldset
          id="hotel-search-location"
          tabIndex={-1}
          aria-describedby={errors.countryCode ? 'hotel-search-location-error' : undefined}
          className="grid min-w-0 gap-3 rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:col-span-2 sm:grid-cols-2 lg:col-span-5"
        >
          <legend className="sr-only">Destination: choose a country, a city, or both</legend>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span id="hotel-search-country-label" className="text-sm font-medium leading-none text-foreground">
              Country
            </span>
            <Controller
              control={control}
              name="countryCode"
              render={({ field }) => (
                <CountrySelect
                  value={field.value}
                  onChange={(next) => {
                    field.onChange(next);
                    clearErrors('countryCode');
                    const city = cities.find((row) => row._id === form.getValues('cityId'));
                    if (city && next && city.countryCode.toUpperCase() !== next.toUpperCase()) {
                      setValue('cityId', '');
                    }
                  }}
                  allowClear
                  placeholder="Any country"
                  ariaLabel="Country"
                  initialCountries={countries}
                />
              )}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span id="hotel-search-city-label" className="text-sm font-medium leading-none text-foreground">
              City
            </span>
            <Controller
              control={control}
              name="cityId"
              render={({ field }) => (
                <CitySelect
                  value={field.value}
                  countryCode={countryCode || undefined}
                  onChange={(next) => {
                    field.onChange(next);
                    clearErrors('countryCode');
                    const city = cities.find((row) => row._id === next);
                    if (city) setValue('countryCode', city.countryCode.toUpperCase());
                  }}
                  allowClear
                  placeholder="Any city"
                  ariaLabel="City"
                  initialCities={cities}
                />
              )}
            />
          </div>
          <div className="sm:col-span-2">
            <FieldError id="hotel-search-location-error" message={errors.countryCode?.message} />
          </div>
        </fieldset>

        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
          <Label htmlFor="hotel-search-dates">Check-in &amp; check-out</Label>
          <Popover open={datesOpen} onOpenChange={setDatesOpen}>
            <PopoverTrigger asChild>
              <Button
                id="hotel-search-dates"
                type="button"
                variant="outline"
                aria-invalid={Boolean(dateError)}
                aria-describedby={dateError ? 'hotel-search-dates-error' : undefined}
                className={cn(
                  'w-full justify-start gap-2 font-mono text-xs font-normal tabular-nums',
                  dateError ? 'border-status-danger' : 'border-input',
                  !selectedRange.from && 'text-muted-foreground',
                )}
              >
                <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-4 shrink-0 text-primary" />
                <span className="truncate">
                  {selectedRange.from && selectedRange.to
                    ? `${format(selectedRange.from, 'MMM d')} – ${format(selectedRange.to, 'MMM d, yyyy')}`
                    : selectedRange.from
                      ? `${format(selectedRange.from, 'MMM d, yyyy')} – check-out?`
                      : 'Select stay dates'}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start" aria-label="Choose check-in and check-out dates">
              <KiboCalendar
                mode="range"
                resetOnSelect
                min={1}
                selected={selectedRange}
                defaultMonth={selectedRange.from}
                disabled={{ before: startOfToday() }}
                className="border-0 bg-transparent"
                onSelect={(range) => {
                  clearErrors(['checkIn', 'checkOut']);
                  setValue('checkIn', range?.from ? toIsoDate(range.from) : '');
                  setValue('checkOut', range?.to ? toIsoDate(range.to) : '');
                  if (range?.from && range.to && range.to > range.from) setDatesOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
          <FieldError id="hotel-search-dates-error" message={dateError} />
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
          <span id="hotel-search-guests-label" className="text-sm font-medium leading-none text-foreground">
            Guests
          </span>
          <Controller
            control={control}
            name="guests"
            render={({ field }) => (
              <CountStepper
                id="hotel-search-guests"
                labelId="hotel-search-guests-label"
                noun="guests"
                value={field.value}
                min={1}
                max={MAX_GUESTS}
                onChange={field.onChange}
                invalid={Boolean(errors.guests)}
                describedBy={errors.guests ? 'hotel-search-guests-error' : undefined}
              />
            )}
          />
          <FieldError id="hotel-search-guests-error" message={errors.guests?.message} />
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
          <span id="hotel-search-rooms-label" className="text-sm font-medium leading-none text-foreground">
            Rooms
          </span>
          <Controller
            control={control}
            name="rooms"
            render={({ field }) => (
              <CountStepper
                id="hotel-search-rooms"
                labelId="hotel-search-rooms-label"
                noun="rooms"
                value={field.value}
                min={1}
                max={MAX_ROOMS}
                onChange={field.onChange}
                invalid={Boolean(errors.rooms)}
                describedBy={errors.rooms ? 'hotel-search-rooms-error' : undefined}
              />
            )}
          />
          <FieldError id="hotel-search-rooms-error" message={errors.rooms?.message} />
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={showFilters}
            aria-controls="hotel-search-filters"
            onClick={() => setFiltersOpen((open) => !open)}
            className="-ml-2 sm:hidden"
          >
            <FadersHorizontalIcon aria-hidden="true" data-icon="inline-start" />
            {showFilters ? 'Hide price, rating & sort' : 'Price, rating & sort'}
          </Button>
          <p className="hidden text-sm font-medium text-foreground sm:block">Price, rating &amp; sort</p>
        </div>

        <div
          id="hotel-search-filters"
          className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-start', !showFilters && 'max-sm:hidden')}
        >
          <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
            <Label htmlFor="hotel-search-min-price">Min per night (USD)</Label>
            <Controller
              control={control}
              name="minPrice"
              render={({ field }) => (
                <Input
                  {...field}
                  id="hotel-search-min-price"
                  inputMode="decimal"
                  placeholder="0"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.minPrice)}
                  aria-describedby={errors.minPrice ? 'hotel-search-min-price-error' : undefined}
                  className="font-mono tabular-nums"
                />
              )}
            />
            <FieldError id="hotel-search-min-price-error" message={errors.minPrice?.message} />
          </div>

          <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
            <Label htmlFor="hotel-search-max-price">Max per night (USD)</Label>
            <Controller
              control={control}
              name="maxPrice"
              render={({ field }) => (
                <Input
                  {...field}
                  id="hotel-search-max-price"
                  inputMode="decimal"
                  placeholder="No limit"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.maxPrice)}
                  aria-describedby={errors.maxPrice ? 'hotel-search-max-price-error' : undefined}
                  className="font-mono tabular-nums"
                />
              )}
            />
            <FieldError id="hotel-search-max-price-error" message={errors.maxPrice?.message} />
          </div>

          <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
            <Label htmlFor="hotel-search-rating">Minimum rating</Label>
            <Controller
              control={control}
              name="minRating"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="hotel-search-rating"
                    aria-describedby="hotel-search-rating-hint"
                    aria-invalid={Boolean(errors.minRating)}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RATING_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <p id="hotel-search-rating-hint" className="text-xs leading-snug text-muted-foreground">
              Hotels with no ratings yet are left out when a minimum is set.
            </p>
            <FieldError id="hotel-search-rating-error" message={errors.minRating?.message} />
          </div>

          <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
            <Label htmlFor="hotel-search-sort">Sort by</Label>
            <Controller
              control={control}
              name="sortKey"
              render={({ field }) => (
                <Select value={field.value} onValueChange={(next) => field.onChange(next as SortKey)}>
                  <SelectTrigger id="hotel-search-sort">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="flex min-w-0 flex-col justify-end sm:col-span-2 lg:col-span-2 lg:pt-[1.375rem]">
            <Button type="submit" variant="accent" className="w-full" disabled={isPending}>
              <MagnifyingGlassIcon aria-hidden="true" data-icon="inline-start" />
              {isPending ? 'Searching…' : 'Search stays'}
            </Button>
          </div>
        </div>

        {!showFilters && (
          <Button type="submit" variant="accent" className="w-full sm:hidden" disabled={isPending}>
            <MagnifyingGlassIcon aria-hidden="true" data-icon="inline-start" />
            {isPending ? 'Searching…' : 'Search stays'}
          </Button>
        )}
      </div>
    </form>
  );
}
