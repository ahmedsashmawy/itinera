'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Search as MagnifyingGlassIcon, X as XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/shared/field-error';
import { CitySelect, CountrySelect } from '@/components/shared/reference-selects';
import type { CityRow, CountryRow } from '@/lib/api/types';
import { exploreHref, type ExploreFilters } from '../explore-filters';

const MAX_DAY_FILTER = 60;

function dayValue(value: number | undefined): string {
  return value === undefined ? '' : String(value);
}

/**
 * ITN-21: public explore filters. Submitting blocks `minDays > maxDays` inline
 * and forwards canonical `search` / `country` params (never empty strings), so
 * a filtered search is shareable and pagination can keep it.
 */
export function ExploreSearchForm({
  initial,
  countries,
  cities,
  durationError,
}: {
  initial: ExploreFilters;
  countries: CountryRow[];
  cities: CityRow[];
  durationError?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [search, setSearch] = React.useState(initial.search ?? '');
  const [country, setCountry] = React.useState(initial.country ?? '');
  const [city, setCity] = React.useState(initial.city ?? '');
  const [minDays, setMinDays] = React.useState(dayValue(initial.minDays));
  const [maxDays, setMaxDays] = React.useState(dayValue(initial.maxDays));
  const [minDaysError, setMinDaysError] = React.useState<string | null>(null);
  const [maxDaysError, setMaxDaysError] = React.useState<string | null>(durationError ?? null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();

    const parsedMin = minDays.trim() === '' ? undefined : Number(minDays);
    const parsedMax = maxDays.trim() === '' ? undefined : Number(maxDays);

    const dayInvalid = (value: number | undefined) =>
      value !== undefined &&
      (!Number.isInteger(value) || value < 1 || value > MAX_DAY_FILTER);

    const nextMinError = dayInvalid(parsedMin)
      ? `Enter whole day counts between 1 and ${MAX_DAY_FILTER}.`
      : null;
    let nextMaxError = dayInvalid(parsedMax)
      ? `Enter whole day counts between 1 and ${MAX_DAY_FILTER}.`
      : null;
    if (
      !nextMinError &&
      !nextMaxError &&
      parsedMin !== undefined &&
      parsedMax !== undefined &&
      parsedMin > parsedMax
    ) {
      nextMaxError = 'Max days must be at least Min days.';
    }

    setMinDaysError(nextMinError);
    setMaxDaysError(nextMaxError);
    if (nextMinError || nextMaxError) return;

    const filters: ExploreFilters = {
      search: search.trim() || undefined,
      country: country || undefined,
      city: city || undefined,
      minDays: parsedMin,
      maxDays: parsedMax,
      page: 1,
    };

    startTransition(() => {
      router.push(exploreHref(filters, 1));
    });
  };

  const reset = () => {
    setSearch('');
    setCountry('');
    setCity('');
    setMinDays('');
    setMaxDays('');
    setMinDaysError(null);
    setMaxDaysError(null);
    startTransition(() => {
      router.push('/itineraries/explore');
    });
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5"
      aria-label="Search public itineraries"
    >
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="explore-search">Keyword</Label>
          <Input
            id="explore-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Title, country or city"
            maxLength={100}
            autoComplete="off"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Country</Label>
          <CountrySelect
            value={country}
            onChange={(value) => {
              setCountry(value);
              // The selected city may not belong to the new country.
              setCity('');
            }}
            initialCountries={countries}
            allowClear
            ariaLabel="Country"
            className="w-full"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>City</Label>
          <CitySelect
            value={city}
            onChange={setCity}
            countryCode={country || undefined}
            initialCities={cities}
            allowClear
            ariaLabel="City"
            className="w-full"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="explore-min-days">Min days</Label>
            <Input
              id="explore-min-days"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DAY_FILTER}
              value={minDays}
              onChange={(event) => {
                setMinDays(event.target.value);
                setMinDaysError(null);
              }}
              placeholder="1"
              aria-invalid={minDaysError ? true : undefined}
              aria-describedby={minDaysError ? 'explore-min-days-error' : undefined}
            />
            <FieldError id="explore-min-days-error" message={minDaysError} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="explore-max-days">Max days</Label>
            <Input
              id="explore-max-days"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DAY_FILTER}
              value={maxDays}
              onChange={(event) => {
                setMaxDays(event.target.value);
                setMaxDaysError(null);
              }}
              placeholder={`${MAX_DAY_FILTER}`}
              aria-invalid={maxDaysError ? true : undefined}
              aria-describedby={maxDaysError ? 'explore-max-days-error' : undefined}
            />
            <FieldError id="explore-max-days-error" message={maxDaysError} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="accent" disabled={isPending}>
          <MagnifyingGlassIcon data-icon="inline-start" aria-hidden="true" />
          {isPending ? 'Searching…' : 'Search itineraries'}
        </Button>
        <Button type="button" variant="ghost" onClick={reset} disabled={isPending}>
          <XIcon data-icon="inline-start" aria-hidden="true" />
          Clear filters
        </Button>
      </div>
    </form>
  );
}
