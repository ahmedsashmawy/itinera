'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { KiboCombobox, type ComboboxOption } from '@/components/kibo/combobox';
import { apiFetch } from '@/lib/api/client';
import type { CityRow, CountryRow, CurrencyRow, PagedResponse } from '@/lib/api/types';

const REFERENCE_STALE_TIME_MS = 5 * 60 * 1000;

function withPage(path: string, page: number): string {
  const [base, rawQuery = ''] = path.split('?');
  const params = new URLSearchParams(rawQuery);
  params.set('page', String(page));
  return `${base}?${params.toString()}`;
}

/**
 * GEN-12: Fetches every page (`page=1..meta.totalPages`) of a 10-row paginated
 * backend list endpoint so reference dropdowns are never truncated at 10 items.
 */
export async function fetchAllPages<T>(path: string, maxPages = 50): Promise<T[]> {
  const first = await apiFetch<PagedResponse<T>>(withPage(path, 1));
  const totalPages = Math.min(Math.max(first?.meta?.totalPages ?? 1, 1), maxPages);
  if (totalPages === 1) {
    return first?.data ?? [];
  }

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      apiFetch<PagedResponse<T>>(withPage(path, index + 2)),
    ),
  );

  return [...(first?.data ?? []), ...rest.flatMap((page) => page?.data ?? [])];
}

export interface ReferenceSelectBaseProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
  ariaLabel?: string;
}

export interface CountrySelectProps extends ReferenceSelectBaseProps {
  initialCountries?: CountryRow[];
}

/**
 * GEN-12: Searchable country selector backed by `GET /api/reference/countries`.
 */
export function CountrySelect({
  value,
  onChange,
  placeholder = 'Select country...',
  searchPlaceholder = 'Search countries...',
  emptyLabel,
  disabled = false,
  allowClear = false,
  className,
  ariaLabel = 'Country',
  initialCountries,
}: CountrySelectProps) {
  const { data: countries = [], isLoading, isError } = useQuery({
    queryKey: ['reference', 'countries'],
    queryFn: () => fetchAllPages<CountryRow>('/api/reference/countries'),
    staleTime: REFERENCE_STALE_TIME_MS,
    initialData: initialCountries && initialCountries.length > 0 ? initialCountries : undefined,
  });

  const options = React.useMemo<ComboboxOption[]>(
    () =>
      countries.map((country) => ({
        value: country._id,
        label: country.name,
        meta: country._id,
        keywords: [country._id, country.name, country.currency],
      })),
    [countries],
  );

  const resolvedPlaceholder =
    isLoading && options.length === 0 ? 'Loading countries...' : placeholder;
  const resolvedEmptyLabel =
    emptyLabel ?? (isError ? 'Could not load countries.' : 'No matching countries.');

  return (
    <KiboCombobox
      options={options}
      value={value}
      onChange={onChange}
      placeholder={resolvedPlaceholder}
      searchPlaceholder={searchPlaceholder}
      emptyLabel={resolvedEmptyLabel}
      disabled={disabled || (isLoading && options.length === 0)}
      allowClear={allowClear}
      className={className}
      ariaLabel={ariaLabel}
    />
  );
}

export interface CitySelectProps extends ReferenceSelectBaseProps {
  /** Optional ISO country code to filter cities client-side (`GET /api/reference/cities` accepts only `page`). */
  countryCode?: string;
  initialCities?: CityRow[];
}

/**
 * GEN-12: Searchable city selector backed by `GET /api/reference/cities`.
 * Filters by `countryCode` client-side because `PageQueryDto` rejects extra query params.
 */
export function CitySelect({
  value,
  onChange,
  countryCode,
  placeholder = 'Select city...',
  searchPlaceholder = 'Search cities...',
  emptyLabel,
  disabled = false,
  allowClear = false,
  className,
  ariaLabel = 'City',
  initialCities,
}: CitySelectProps) {
  const { data: cities = [], isLoading, isError } = useQuery({
    queryKey: ['reference', 'cities'],
    queryFn: () => fetchAllPages<CityRow>('/api/reference/cities'),
    staleTime: REFERENCE_STALE_TIME_MS,
    initialData: initialCities && initialCities.length > 0 ? initialCities : undefined,
  });

  const normalizedCountry = countryCode?.trim().toUpperCase() || '';

  const filteredCities = React.useMemo(() => {
    if (!normalizedCountry) return cities;
    return cities.filter((city) => city.countryCode.toUpperCase() === normalizedCountry);
  }, [cities, normalizedCountry]);

  const options = React.useMemo<ComboboxOption[]>(
    () =>
      filteredCities.map((city) => ({
        value: city._id,
        label: city.name,
        meta: city.countryCode,
        keywords: [city._id, city.name, city.countryCode],
      })),
    [filteredCities],
  );

  const resolvedPlaceholder = isLoading && cities.length === 0 ? 'Loading cities...' : placeholder;
  const resolvedEmptyLabel =
    emptyLabel ??
    (isLoading && cities.length === 0
      ? 'Loading cities...'
      : isError
        ? 'Could not load cities.'
        : normalizedCountry && filteredCities.length === 0
          ? 'No cities found for this country.'
          : 'No matching cities.');

  return (
    <KiboCombobox
      options={options}
      value={value}
      onChange={onChange}
      placeholder={resolvedPlaceholder}
      searchPlaceholder={searchPlaceholder}
      emptyLabel={resolvedEmptyLabel}
      disabled={disabled || (isLoading && cities.length === 0)}
      allowClear={allowClear}
      className={className}
      ariaLabel={ariaLabel}
    />
  );
}

export interface CurrencySelectProps extends ReferenceSelectBaseProps {
  initialCurrencies?: CurrencyRow[];
}

/**
 * GEN-12: Searchable currency selector backed by `GET /api/reference/currencies`.
 */
export function CurrencySelect({
  value,
  onChange,
  placeholder = 'Select currency...',
  searchPlaceholder = 'Search currencies...',
  emptyLabel,
  disabled = false,
  allowClear = false,
  className,
  ariaLabel = 'Currency',
  initialCurrencies,
}: CurrencySelectProps) {
  const { data: currencies = [], isLoading, isError } = useQuery({
    queryKey: ['reference', 'currencies'],
    queryFn: () => fetchAllPages<CurrencyRow>('/api/reference/currencies'),
    staleTime: REFERENCE_STALE_TIME_MS,
    initialData: initialCurrencies && initialCurrencies.length > 0 ? initialCurrencies : undefined,
  });

  const options = React.useMemo<ComboboxOption[]>(
    () =>
      currencies.map((currency) => ({
        value: currency.code,
        label: currency.code,
        meta: `${currency.exponent} decimals`,
        keywords: [currency.code],
      })),
    [currencies],
  );

  const resolvedPlaceholder =
    isLoading && options.length === 0 ? 'Loading currencies...' : placeholder;
  const resolvedEmptyLabel =
    emptyLabel ?? (isError ? 'Could not load currencies.' : 'No matching currencies.');

  return (
    <KiboCombobox
      options={options}
      value={value}
      onChange={onChange}
      placeholder={resolvedPlaceholder}
      searchPlaceholder={searchPlaceholder}
      emptyLabel={resolvedEmptyLabel}
      disabled={disabled || (isLoading && options.length === 0)}
      allowClear={allowClear}
      className={className}
      ariaLabel={ariaLabel}
    />
  );
}
