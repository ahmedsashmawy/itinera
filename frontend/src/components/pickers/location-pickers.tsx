'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckIcon,
  GlobeHemisphereEastIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
} from '@phosphor-icons/react';
import { fetchAllPages } from '@/components/shared/reference-selects';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { CityRow, CountryRow } from '@/lib/api/types';
import { CountryFlag } from './country-flag';
import { PickerField } from './picker-field';
import { PickerSurface } from './picker-surface';

const REFERENCE_STALE_TIME_MS = 5 * 60 * 1000;
const DIACRITICS = /[\u0300-\u036f]/g;

/** Case- and accent-insensitive normalisation used by every search in this file. */
export function normalizeSearchText(value: string): string {
  return value.normalize('NFD').replace(DIACRITICS, '').toLowerCase();
}

let regionNames: Intl.DisplayNames | null | undefined;

/** English region name for an ISO 3166-1 alpha-2 code, or the code itself when unknown. */
export function getRegionName(code: string): string {
  const normalized = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!normalized) return '';
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
    } catch {
      regionNames = null;
    }
  }
  try {
    return regionNames?.of(normalized) ?? normalized;
  } catch {
    return normalized;
  }
}

export interface SearchListProps<T> {
  /** Items already scoped by the picker (e.g. cities of one country). */
  items: T[];
  getKey: (item: T) => string;
  /** Normalised text (`normalizeSearchText`) matched against the typed query. */
  getSearchText: (item: T) => string;
  isSelected: (item: T) => boolean;
  renderOption: (item: T, selected: boolean) => React.ReactNode;
  onSelect: (item: T) => void;
  /** Accessible names for the combobox and the listbox. */
  searchLabel: string;
  searchPlaceholder: string;
  listLabel: string;
  emptyLabel: string;
  emptyIcon?: React.ReactNode;
  loading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Focus target handed to `PickerSurface`; also attached to the search input. */
  inputRef: React.RefObject<HTMLInputElement | null>;
}

/**
 * The shared keyboard listbox behind every location picker: a `combobox` search
 * input, an `aria-activedescendant` cursor (Arrow/Home/End/Enter) and a
 * `listbox` of 44 px option rows. Loading, empty and error/Retry states included.
 */
export function SearchList<T>({
  items,
  getKey,
  getSearchText,
  isSelected,
  renderOption,
  onSelect,
  searchLabel,
  searchPlaceholder,
  listLabel,
  emptyLabel,
  emptyIcon,
  loading = false,
  isError = false,
  onRetry,
  inputRef,
}: SearchListProps<T>) {
  const listId = React.useId();
  const inputId = React.useId();
  const [query, setQuery] = React.useState('');
  const [activeIndex, setActiveIndex] = React.useState(-1);

  const normalizedQuery = React.useMemo(() => normalizeSearchText(query), [query]);

  const filtered = React.useMemo(
    () =>
      normalizedQuery
        ? items.filter((item) => getSearchText(item).includes(normalizedQuery))
        : items,
    [items, normalizedQuery, getSearchText],
  );

  const activeItem = activeIndex >= 0 ? filtered[activeIndex] : undefined;
  const activeDescendant = activeItem ? `${listId}-option-${getKey(activeItem)}` : undefined;

  const handleQueryChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setQuery(next);
    // Typing highlights the best match so Enter selects it immediately.
    setActiveIndex(next ? 0 : -1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (filtered.length === 0) return;
      const next =
        event.key === 'ArrowDown'
          ? activeIndex >= filtered.length - 1
            ? 0
            : activeIndex + 1
          : activeIndex <= 0
            ? filtered.length - 1
            : activeIndex - 1;
      setActiveIndex(next);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      if (filtered.length > 0) setActiveIndex(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      if (filtered.length > 0) setActiveIndex(filtered.length - 1);
      return;
    }
    if (event.key === 'Enter') {
      const target = activeIndex >= 0 ? filtered[activeIndex] : undefined;
      if (target) {
        event.preventDefault();
        onSelect(target);
      }
    }
  };

  React.useEffect(() => {
    if (activeIndex < 0) return;
    const item = filtered[activeIndex];
    if (!item) return;
    document
      .getElementById(`${listId}-option-${getKey(item)}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, filtered, getKey, listId]);

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-2 py-6">
        <p className="text-sm text-muted-foreground">Could not load the list.</p>
        {onRetry ? (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-1" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 rounded-lg border border-input bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
        <MagnifyingGlassIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <label htmlFor={inputId} className="sr-only">
          {searchLabel}
        </label>
        <input
          id={inputId}
          ref={inputRef}
          type="search"
          autoComplete="off"
          role="combobox"
          aria-expanded={true}
          aria-controls={listId}
          aria-activedescendant={activeDescendant}
          aria-autocomplete="list"
          placeholder={searchPlaceholder}
          value={query}
          onChange={handleQueryChange}
          onKeyDown={handleKeyDown}
          className="h-10 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none md:text-sm"
        />
      </div>

      <div id={listId} role="listbox" aria-label={listLabel} className="flex flex-col gap-1">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-1 py-6 text-center">
            {emptyIcon ? (
              <span
                aria-hidden="true"
                className="mb-1 flex size-6 items-center justify-center text-muted-foreground [&_svg]:size-6"
              >
                {emptyIcon}
              </span>
            ) : null}
            <p className="text-sm text-muted-foreground">{emptyLabel}</p>
          </div>
        ) : (
          filtered.map((item, index) => {
            const key = getKey(item);
            const selected = isSelected(item);
            const active = item === activeItem;
            return (
              <div
                key={key}
                id={`${listId}-option-${key}`}
                role="option"
                aria-selected={selected}
                data-active={active || undefined}
                onClick={() => onSelect(item)}
                onMouseMove={() => setActiveIndex(index)}
                className={cn(
                  'flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-lg px-3 py-2 outline-none',
                  active && 'bg-surface-subtle',
                )}
              >
                {renderOption(item, selected)}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

interface CountryOption {
  row: CountryRow;
  search: string;
}

export interface CountryPickerProps {
  /** Always-visible label (also the surface title). */
  label: string;
  /** Selected ISO 3166-1 alpha-2 code. */
  value?: string;
  onChange: (code: string) => void;
  placeholder?: string;
  /** `bar` = segment of the combined search bar; `field` = standalone control. */
  appearance?: 'bar' | 'field';
  invalid?: boolean;
  /** id of the inline error message, announced on the trigger. */
  describedBy?: string;
  disabled?: boolean;
  id?: string;
  /** When set, mirrors the selection into a hidden input for native forms. */
  name?: string;
  className?: string;
}

/**
 * `DESIGN.md` "Country / city": a flag + name trigger opened through
 * `PickerSurface`, with a keyboard listbox searching every country page at once
 * (shared with `CountrySelect` through the `['reference','countries']` cache).
 */
export function CountryPicker({
  label,
  value,
  onChange,
  placeholder = 'Select country',
  appearance = 'field',
  invalid,
  describedBy,
  disabled,
  id,
  name,
  className,
}: CountryPickerProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);

  const countriesQuery = useQuery({
    queryKey: ['reference', 'countries'],
    queryFn: () => fetchAllPages<CountryRow>('/api/reference/countries'),
    staleTime: REFERENCE_STALE_TIME_MS,
  });

  const countries = React.useMemo(() => countriesQuery.data ?? [], [countriesQuery.data]);

  const options = React.useMemo<CountryOption[]>(
    () =>
      countries.map((row) => ({
        row,
        search: normalizeSearchText(`${row.name} ${row._id}`),
      })),
    [countries],
  );

  const getSearchText = React.useCallback((option: CountryOption) => option.search, []);
  const getKey = React.useCallback((option: CountryOption) => option.row._id, []);
  const isSelected = React.useCallback(
    (option: CountryOption) => option.row._id === value,
    [value],
  );

  const selected = countries.find((country) => country._id === value);

  const select = (option: CountryOption) => {
    onChange(option.row._id);
    setOpen(false);
  };

  return (
    <>
      {name ? <input type="hidden" name={name} value={value ?? ''} readOnly /> : null}
      <PickerSurface
        tall
        open={open}
        onOpenChange={setOpen}
        title={label}
        initialFocusRef={inputRef}
        trigger={
          <PickerField
            id={id}
            label={label}
            value={selected?.name ?? value}
            placeholder={placeholder}
            appearance={appearance}
            invalid={invalid}
            describedBy={describedBy}
            disabled={disabled}
            className={className}
            icon={value ? <CountryFlag code={value} /> : <GlobeHemisphereEastIcon />}
          />
        }
      >
        <SearchList
          items={options}
          getKey={getKey}
          getSearchText={getSearchText}
          isSelected={isSelected}
          onSelect={select}
          renderOption={(option, isChosen) => (
            <>
              <CountryFlag code={option.row._id} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {option.row.name}
              </span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {option.row._id}
              </span>
              {isChosen ? (
                <CheckIcon
                  aria-hidden="true"
                  weight="bold"
                  className="size-4 shrink-0 text-primary"
                />
              ) : null}
            </>
          )}
          searchLabel="Search countries"
          searchPlaceholder="Search countries..."
          listLabel={label}
          emptyLabel="No matching countries."
          emptyIcon={<GlobeHemisphereEastIcon />}
          loading={countriesQuery.isLoading && countries.length === 0}
          isError={countriesQuery.isError}
          onRetry={() => void countriesQuery.refetch()}
          inputRef={inputRef}
        />
      </PickerSurface>
    </>
  );
}

interface CityOption {
  row: CityRow;
  search: string;
}

export interface CityPickerProps extends CountryPickerProps {
  /** ISO country code the city list is filtered to. Without it the trigger is disabled. */
  countryCode?: string;
}

/**
 * `DESIGN.md` "Country / city": city selection filtered to one country. Without
 * a `countryCode` the field is disabled and says why. Shares
 * `['reference','cities']` with `CitySelect`.
 */
export function CityPicker({
  label,
  value,
  onChange,
  countryCode,
  placeholder = 'Select city',
  appearance = 'field',
  invalid,
  disabled,
  id,
  name,
  className,
}: CityPickerProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);

  const normalizedCountry = countryCode?.trim().toUpperCase() ?? '';
  const missingCountry = normalizedCountry.length === 0;

  const citiesQuery = useQuery({
    queryKey: ['reference', 'cities'],
    queryFn: () => fetchAllPages<CityRow>('/api/reference/cities'),
    staleTime: REFERENCE_STALE_TIME_MS,
    enabled: !missingCountry,
  });

  const cities = React.useMemo(() => citiesQuery.data ?? [], [citiesQuery.data]);

  const scoped = React.useMemo(
    () =>
      missingCountry
        ? []
        : cities.filter((city) => city.countryCode.toUpperCase() === normalizedCountry),
    [cities, missingCountry, normalizedCountry],
  );

  const options = React.useMemo<CityOption[]>(
    () =>
      scoped.map((row) => ({
        row,
        search: normalizeSearchText(`${row.name} ${row.countryCode}`),
      })),
    [scoped],
  );

  const getSearchText = React.useCallback((option: CityOption) => option.search, []);
  const getKey = React.useCallback((option: CityOption) => option.row._id, []);
  const isSelected = React.useCallback((option: CityOption) => option.row._id === value, [value]);

  const selected = scoped.find((city) => city._id === value);
  const countryLabel = getRegionName(selected?.countryCode ?? normalizedCountry);

  const select = (option: CityOption) => {
    onChange(option.row._id);
    setOpen(false);
  };

  return (
    <>
      {name ? <input type="hidden" name={name} value={value ?? ''} readOnly /> : null}
      <PickerSurface
        tall
        open={open}
        onOpenChange={setOpen}
        title={label}
        initialFocusRef={inputRef}
        trigger={
          <PickerField
            id={id}
            label={label}
            value={missingCountry ? undefined : (selected?.name ?? value)}
            hint={countryLabel || undefined}
            placeholder={placeholder}
            appearance={appearance}
            invalid={invalid}
            disabled={disabled || missingCountry}
            title={missingCountry ? 'Choose a country first' : undefined}
            className={className}
            icon={<MapPinIcon />}
          />
        }
      >
        <SearchList
          items={options}
          getKey={getKey}
          getSearchText={getSearchText}
          isSelected={isSelected}
          onSelect={select}
          renderOption={(option, isChosen) => (
            <>
              <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {option.row.name}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {getRegionName(option.row.countryCode)}
              </span>
              {isChosen ? (
                <CheckIcon
                  aria-hidden="true"
                  weight="bold"
                  className="size-4 shrink-0 text-primary"
                />
              ) : null}
            </>
          )}
          searchLabel="Search cities"
          searchPlaceholder="Search cities..."
          listLabel={label}
          emptyLabel="No matching cities."
          emptyIcon={<MapPinIcon />}
          loading={citiesQuery.isLoading && cities.length === 0}
          isError={citiesQuery.isError}
          onRetry={() => void citiesQuery.refetch()}
          inputRef={inputRef}
        />
      </PickerSurface>
      {missingCountry ? (
        <p className="mt-1 px-4 text-xs text-muted-foreground">Choose a country first</p>
      ) : null}
    </>
  );
}
