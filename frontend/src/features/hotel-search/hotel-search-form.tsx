'use client';

import * as React from 'react';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryStates } from 'nuqs';
import { startOfToday } from 'date-fns';
import { useReducedMotion } from 'motion/react';
import {
  SlidersHorizontal as FadersHorizontalIcon,
  Search as MagnifyingGlassIcon,
  Star as StarIcon,
  Users as UsersIcon,
} from 'lucide-react';
import { SlidingPill } from '@/components/shared/motion-primitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { DateRangePicker } from '@/components/pickers/date-range-picker';
import { CityPicker, CountryPicker } from '@/components/pickers/location-pickers';
import { PickerField } from '@/components/pickers/picker-field';
import { PickerSurface } from '@/components/pickers/picker-surface';
import { Stepper } from '@/components/pickers/stepper';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import type { CityRow, CountryRow } from '@/lib/api/types';
import { currencyExponent, toMinorUnits } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import {
  MAX_GUESTS,
  MAX_ROOMS,
  PLATFORM_CURRENCY,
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
  { value: 'any', label: 'Any', hasStar: false, ariaLabel: 'Any rating' },
  { value: '1', label: '1+', hasStar: true, ariaLabel: '1+ stars' },
  { value: '2', label: '2+', hasStar: true, ariaLabel: '2+ stars' },
  { value: '3', label: '3+', hasStar: true, ariaLabel: '3+ stars' },
  { value: '4', label: '4+', hasStar: true, ariaLabel: '4+ stars' },
  { value: '5', label: '5', hasStar: true, ariaLabel: '5 stars' },
] as const;

const PRICE_PATTERN = /^\d+(\.\d+)?$/;

/** Whole units of the platform currency per night; a typed price above this widens the slider track. */
const PRICE_SLIDER_MAX = 5000;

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
  guests: { fieldId: 'hotel-search-guests-rooms', label: 'guests' },
  rooms: { fieldId: 'hotel-search-guests-rooms', label: 'rooms' },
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

/** A typed price is already in major (platform-currency) units; blank/invalid means unset. */
function priceNumber(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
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

/** Segmented, keyboard-driven minimum-rating control (`radiogroup`). */
function RatingRadiogroup({
  value,
  onChange,
  describedBy,
}: {
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const activeIndex = Math.max(0, RATING_OPTIONS.findIndex((option) => option.value === value));

  const moveTo = (index: number) => {
    const next = RATING_OPTIONS[(index + RATING_OPTIONS.length) % RATING_OPTIONS.length];
    onChange(next.value);
    document.getElementById(`hotel-search-rating-${next.value}`)?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault();
        moveTo(index + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault();
        moveTo(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        moveTo(0);
        break;
      case 'End':
        event.preventDefault();
        moveTo(RATING_OPTIONS.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div
      id="hotel-search-rating"
      role="radiogroup"
      aria-labelledby="hotel-search-rating-label"
      aria-describedby={describedBy}
      tabIndex={-1}
      className="grid h-12 grid-cols-6 gap-1 rounded-lg border border-border bg-surface-subtle p-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {RATING_OPTIONS.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            id={`hotel-search-rating-${option.value}`}
            type="button"
            role="radio"
            aria-label={option.ariaLabel}
            aria-checked={selected}
            tabIndex={index === activeIndex ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'group relative z-0 inline-flex h-full cursor-pointer items-center justify-center gap-0.5 rounded-md px-1.5 text-sm whitespace-nowrap tabular-nums transition-[color,transform] duration-150 [transition-timing-function:var(--ease-out)] active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              selected
                ? cn(
                    'font-semibold text-foreground',
                    shouldReduceMotion && 'bg-card shadow-xs ring-1 ring-border/70',
                  )
                : 'font-medium text-muted-foreground hover:text-foreground',
            )}
          >
            {selected && !shouldReduceMotion && (
              <SlidingPill
                layoutId="hotel-rating-pill"
                className="bg-card shadow-xs ring-1 ring-border/70"
              />
            )}
            {option.label}
            {option.hasStar && (
              <StarIcon
                aria-hidden="true"
                className={cn(
                  'size-3.5 shrink-0 transition-colors duration-150',
                  selected
                    ? 'fill-accent text-accent'
                    : 'fill-current text-muted-foreground/55 group-hover:text-accent/80',
                )}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Combined Guests & rooms picker matching the Country/City/Dates search bar segments. */
function GuestsRoomsPicker({
  guests,
  rooms,
  onGuestsChange,
  onRoomsChange,
  guestsError,
  roomsError,
  describedBy,
}: {
  guests: number;
  rooms: number;
  onGuestsChange: (next: number) => void;
  onRoomsChange: (next: number) => void;
  guestsError?: string;
  roomsError?: string;
  describedBy?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const invalid = Boolean(guestsError || roomsError);
  const summary = `${guests} ${guests === 1 ? 'guest' : 'guests'} · ${rooms} ${rooms === 1 ? 'room' : 'rooms'}`;

  return (
    <PickerSurface
      open={open}
      onOpenChange={setOpen}
      title="Guests & rooms"
      align="end"
      className="w-80"
      footer={
        <div className="flex w-full justify-end">
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      }
      trigger={
        <PickerField
          id="hotel-search-guests-rooms"
          label="Guests & rooms"
          value={summary}
          icon={<UsersIcon />}
          appearance="bar"
          invalid={invalid}
          describedBy={describedBy}
        />
      }
    >
      <div className="divide-y divide-border">
        <div className="flex min-h-16 items-center justify-between gap-4 py-2">
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">Guests</span>
            <span className="text-xs text-muted-foreground">Adults &amp; children</span>
          </div>
          <Stepper
            id="hotel-search-guests"
            label="Guests"
            value={guests}
            min={1}
            max={MAX_GUESTS}
            onChange={onGuestsChange}
            description={guestsError}
          />
        </div>
        <div className="flex min-h-16 items-center justify-between gap-4 py-2">
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">Rooms</span>
            <span className="text-xs text-muted-foreground">Separate rooms</span>
          </div>
          <Stepper
            id="hotel-search-rooms"
            label="Rooms"
            value={rooms}
            min={1}
            max={MAX_ROOMS}
            onChange={onRoomsChange}
            description={roomsError}
          />
        </div>
      </div>
    </PickerSurface>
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
export function HotelSearchForm({ initial, cities }: HotelSearchFormProps) {
  const [isPending, startTransition] = React.useTransition();
  const [, setSearchParams] = useQueryStates(hotelSearchParsers, {
    shallow: false,
    history: 'push',
    scroll: false,
    startTransition,
  });
  const [today] = React.useState(() => toIsoDate(startOfToday()));
  const schema = React.useMemo(() => buildSchema(today), [today]);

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

  const [countryCode, checkIn, checkOut, guests, rooms, minPrice, maxPrice] = useWatch({
    control,
    name: ['countryCode', 'checkIn', 'checkOut', 'guests', 'rooms', 'minPrice', 'maxPrice'],
  });

  // The slider speaks whole dollars; the inputs keep their exact typed strings.
  const typedMinPrice = priceNumber(minPrice);
  const typedMaxPrice = priceNumber(maxPrice);
  const priceSliderMax = Math.max(
    PRICE_SLIDER_MAX,
    Math.ceil(typedMinPrice ?? 0),
    Math.ceil(typedMaxPrice ?? 0),
  );
  const minThumb = Math.min(priceSliderMax, Math.max(0, typedMinPrice ?? 0));
  const maxThumb = Math.min(priceSliderMax, Math.max(minThumb, typedMaxPrice ?? priceSliderMax));

  const guestsRoomsDescribedBy =
    [
      errors.guests ? 'hotel-search-guests-error' : undefined,
      errors.rooms ? 'hotel-search-rooms-error' : undefined,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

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
      className="flex flex-col gap-5"
    >
      <FormErrorSummary errors={summaryItems(errors)} submitCount={submitCount} />

      {/* One search bar from `md` up: hairline-separated segments on one surface. */}
      <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border shadow-[var(--shadow-pop)] md:grid-cols-2 lg:grid-cols-12">
        <fieldset
          id="hotel-search-location"
          tabIndex={-1}
          aria-describedby={errors.countryCode ? 'hotel-search-location-error' : undefined}
          className="grid min-w-0 gap-2 bg-card p-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring sm:grid-cols-2 lg:col-span-4"
        >
          <legend className="sr-only">Destination: choose a country, a city, or both</legend>
          <div className="min-w-0">
            <Controller
              control={control}
              name="countryCode"
              render={({ field }) => (
                <CountryPicker
                  id="hotel-search-country"
                  label="Country"
                  value={field.value || undefined}
                  onChange={(next) => {
                    field.onChange(next);
                    clearErrors('countryCode');
                    const city = cities.find((row) => row._id === form.getValues('cityId'));
                    if (city && next && city.countryCode.toUpperCase() !== next.toUpperCase()) {
                      setValue('cityId', '');
                    }
                  }}
                  placeholder="Any country"
                  appearance="bar"
                  invalid={Boolean(errors.countryCode)}
                  describedBy={errors.countryCode ? 'hotel-search-location-error' : undefined}
                />
              )}
            />
          </div>
          <div className="min-w-0">
            <Controller
              control={control}
              name="cityId"
              render={({ field }) => (
                <CityPicker
                  id="hotel-search-city"
                  label="City"
                  value={field.value || undefined}
                  countryCode={countryCode || undefined}
                  onChange={(next) => {
                    field.onChange(next);
                    clearErrors('countryCode');
                    const city = cities.find((row) => row._id === next);
                    if (city) setValue('countryCode', city.countryCode.toUpperCase());
                  }}
                  placeholder="Any city"
                  appearance="bar"
                />
              )}
            />
          </div>
          {errors.countryCode ? (
            <div className="px-2 sm:col-span-2">
              <FieldError id="hotel-search-location-error" message={errors.countryCode.message} />
            </div>
          ) : null}
        </fieldset>

        <div
          id="hotel-search-dates"
          tabIndex={-1}
          className="flex min-w-0 flex-col justify-center bg-card p-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring lg:col-span-3"
        >
          <DateRangePicker
            label="Dates"
            startLabel="Check-in"
            endLabel="Check-out"
            nightsLabel="nights"
            appearance="bar"
            minDate={today}
            invalid={Boolean(dateError)}
            describedBy={dateError ? 'hotel-search-dates-error' : undefined}
            value={{ from: checkIn || undefined, to: checkOut || undefined }}
            onChange={(next) => {
              clearErrors(['checkIn', 'checkOut']);
              setValue('checkIn', next.from ?? '');
              setValue('checkOut', next.to ?? '');
            }}
          />
          <FieldError id="hotel-search-dates-error" message={dateError} />
        </div>

        <div className="flex min-w-0 flex-col justify-center bg-card p-2 lg:col-span-3">
          <GuestsRoomsPicker
            guests={guests}
            rooms={rooms}
            onGuestsChange={(next) => {
              clearErrors('guests');
              setValue('guests', next);
            }}
            onRoomsChange={(next) => {
              clearErrors('rooms');
              setValue('rooms', next);
            }}
            guestsError={errors.guests?.message}
            roomsError={errors.rooms?.message}
            describedBy={guestsRoomsDescribedBy}
          />
          <FieldError id="hotel-search-guests-error" message={errors.guests?.message} />
          <FieldError id="hotel-search-rooms-error" message={errors.rooms?.message} />
        </div>

        <div className="flex items-center bg-card p-2 lg:col-span-2">
          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={isPending}>
            <MagnifyingGlassIcon aria-hidden="true" data-icon="inline-start" />
            {isPending ? 'Searching…' : 'Search stays'}
          </Button>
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
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-200 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none sm:grid-rows-none sm:opacity-100',
            showFilters
              ? 'max-sm:grid-rows-[1fr] max-sm:opacity-100'
              : 'max-sm:grid-rows-[0fr] max-sm:opacity-0',
          )}
        >
          <div className="grid min-h-0 gap-4 overflow-hidden sm:grid-cols-2 lg:grid-cols-12 lg:items-start">
            <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 lg:col-span-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex min-w-0 flex-col gap-2">
                  <Label htmlFor="hotel-search-min-price">Min per night ({PLATFORM_CURRENCY})</Label>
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
                        className="h-12 rounded-lg border border-input bg-card px-3 font-mono tabular-nums"
                      />
                    )}
                  />
                  <FieldError id="hotel-search-min-price-error" message={errors.minPrice?.message} />
                </div>

                <div className="flex min-w-0 flex-col gap-2">
                  <Label htmlFor="hotel-search-max-price">Max per night ({PLATFORM_CURRENCY})</Label>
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
                        className="h-12 rounded-lg border border-input bg-card px-3 font-mono tabular-nums"
                      />
                    )}
                  />
                  <FieldError id="hotel-search-max-price-error" message={errors.maxPrice?.message} />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span id="hotel-search-price-range-label" className="text-xs font-medium text-muted-foreground">
                  Nightly price range ({PLATFORM_CURRENCY})
                </span>
                <Slider
                  aria-labelledby="hotel-search-price-range-label"
                  min={0}
                  max={priceSliderMax}
                  step={1}
                  value={[minThumb, maxThumb]}
                  onValueChange={([nextMin, nextMax]) => {
                    if (nextMin !== minThumb) {
                      setValue('minPrice', String(nextMin));
                      clearErrors('minPrice');
                    }
                    if (nextMax !== maxThumb) {
                      setValue('maxPrice', String(nextMax));
                      clearErrors('maxPrice');
                    }
                  }}
                  className="w-full py-1.5"
                />
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {PLATFORM_CURRENCY} {minThumb} – {typedMaxPrice === null ? `${priceSliderMax}+` : maxThumb}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 lg:col-span-5">
              <Label id="hotel-search-rating-label">Minimum rating</Label>
              <Controller
                control={control}
                name="minRating"
                render={({ field }) => (
                  <RatingRadiogroup
                    value={field.value}
                    onChange={field.onChange}
                    describedBy="hotel-search-rating-hint"
                  />
                )}
              />
              <p id="hotel-search-rating-hint" className="text-xs leading-snug text-muted-foreground">
                Hotels with no ratings yet are left out when a minimum is set.
              </p>
              <FieldError id="hotel-search-rating-error" message={errors.minRating?.message} />
            </div>

            <div className="flex min-w-0 flex-col gap-2 lg:col-span-3">
              <Label htmlFor="hotel-search-sort">Sort by</Label>
              <Controller
                control={control}
                name="sortKey"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={(next) => field.onChange(next as SortKey)}>
                    <SelectTrigger id="hotel-search-sort" className="h-12 rounded-lg">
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
          </div>
        </div>
      </div>
    </form>
  );
}
