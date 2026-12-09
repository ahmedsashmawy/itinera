'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { KiboCombobox, type ComboboxOption } from '@/components/kibo/combobox';
import { fetchAllPages } from '@/components/shared/reference-selects';
import type { AirportRow, CityRow } from '@/lib/api/types';

const REFERENCE_STALE_TIME_MS = 5 * 60 * 1000;

export interface AirportComboboxProps {
  value?: string;
  onChange: (iata: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  id?: string;
  allowClear?: boolean;
  className?: string;
}

/**
 * FLT-02 / GEN-12: read-only airport picker backed by every page of
 * `GET /api/airports`. Items are keyed by `_id` (the three-letter IATA code)
 * and searchable by IATA, airport name, and city, with the IANA zone as hint.
 */
export function AirportCombobox({
  value,
  onChange,
  placeholder = 'Select an airport...',
  ariaLabel = 'Airport',
  disabled = false,
  id,
  allowClear = false,
  className,
}: AirportComboboxProps) {
  const airportsQuery = useQuery({
    queryKey: ['reference', 'airports'],
    queryFn: () => fetchAllPages<AirportRow>('/api/airports'),
    staleTime: REFERENCE_STALE_TIME_MS,
  });

  // City names are only used to widen search keywords; a failure here must
  // never block the airport list itself.
  const citiesQuery = useQuery({
    queryKey: ['reference', 'cities'],
    queryFn: () => fetchAllPages<CityRow>('/api/reference/cities'),
    staleTime: REFERENCE_STALE_TIME_MS,
    retry: false,
  });

  const cityNames = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const city of citiesQuery.data ?? []) {
      map.set(city._id, city.name);
    }
    return map;
  }, [citiesQuery.data]);

  const options = React.useMemo<ComboboxOption[]>(
    () =>
      (airportsQuery.data ?? []).map((airport) => {
        const cityName = cityNames.get(airport.cityId);
        return {
          value: airport._id,
          label: airport.name,
          triggerCode: airport._id,
          triggerLabel: airport.name,
          meta: airport.timeZone,
          keywords: [
            airport._id,
            airport.name,
            airport.cityId,
            airport.countryCode,
            airport.timeZone,
            ...(cityName ? [cityName] : []),
          ],
        };
      }),
    [airportsQuery.data, cityNames],
  );

  const isLoading = airportsQuery.isLoading && options.length === 0;
  const resolvedPlaceholder = isLoading ? 'Loading airports...' : placeholder;
  const resolvedEmptyLabel = airportsQuery.isError
    ? 'Could not load airports.'
    : 'No matching airports.';

  return (
    <KiboCombobox
      id={id}
      options={options}
      value={value}
      onChange={onChange}
      placeholder={resolvedPlaceholder}
      searchPlaceholder="Search by IATA, airport, or city..."
      emptyLabel={resolvedEmptyLabel}
      disabled={disabled || isLoading}
      allowClear={allowClear}
      className={className}
      ariaLabel={ariaLabel}
    />
  );
}
