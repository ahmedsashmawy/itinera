'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  PlaneLanding as AirplaneLandingIcon,
  PlaneTakeoff as AirplaneTakeoffIcon,
  Check as CheckIcon,
  History as ClockCounterClockwiseIcon,
  Search as MagnifyingGlassIcon,
  X as XIcon,
} from 'lucide-react';
import { fetchAllPages } from '@/components/shared/reference-selects';
import { PickerField } from '@/components/pickers/picker-field';
import { PickerSurface } from '@/components/pickers/picker-surface';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { AirportRow, CityRow } from '@/lib/api/types';

const REFERENCE_STALE_TIME_MS = 5 * 60 * 1000;
/** Only the first matches are rendered/kept in the listbox (perf). */
const MAX_RENDERED_OPTIONS = 200;
/** Recent chips shown, and the maximum persisted in the cookie. */
const MAX_RECENT_CODES = 4;
const RECENTS_COOKIE = 'itinera-recent-airports';
const RECENTS_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;
const SEARCH_INPUT_NAME = 'Search airports';

const DIACRITICS = /[\u0300-\u036f]/g;

/** Case- and accent-insensitive form used for matching (NFD + strip diacritics). */
function normalize(value: string): string {
  return value.normalize('NFD').replace(DIACRITICS, '').toLowerCase();
}

/**
 * Accent-insensitive normalisation that remembers where every normalised
 * character came from, so a match can be mapped back onto the original text
 * even when stripping diacritics changes the length.
 */
function normalizeWithIndex(value: string): { text: string; index: number[] } {
  const points = Array.from(value);
  let text = '';
  const index: number[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const stripped = points[i].normalize('NFD').replace(DIACRITICS, '').toLowerCase();
    for (const character of stripped) {
      text += character;
      index.push(i);
    }
  }
  return { text, index };
}

/** `[start, end)` in original code points, or `null` when there is no match. */
function findMatch(text: string, query: string): [number, number] | null {
  const needle = normalize(query);
  if (!needle) return null;
  const { text: haystack, index } = normalizeWithIndex(text);
  const at = haystack.indexOf(needle);
  if (at === -1) return null;
  const start = index[at];
  const end = index[at + needle.length - 1];
  if (start === undefined || end === undefined) return null;
  return [start, end + 1];
}

/**
 * Recents live in a cookie, not React state: `useSyncExternalStore` reads the
 * raw cookie (with a server snapshot for hydration) and every write pings the
 * listeners, so there is no `setState`-in-effect and no hydration mismatch.
 */
const recentsListeners = new Set<() => void>();

function notifyRecents(): void {
  for (const listener of recentsListeners) listener();
}

function subscribeRecents(listener: () => void): () => void {
  recentsListeners.add(listener);
  return () => {
    recentsListeners.delete(listener);
  };
}

function getRecentsSnapshot(): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|; )${RECENTS_COOKIE}=([^;]*)`));
  return match?.[1] ?? '';
}

function getRecentsServerSnapshot(): string {
  return '';
}

function parseRecentCodes(raw: string): string[] {
  return raw
    .split(',')
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean)
    .slice(0, MAX_RECENT_CODES);
}

function writeRecentCodes(codes: string[]): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${RECENTS_COOKIE}=${codes
    .slice(0, MAX_RECENT_CODES)
    .join(',')}; path=/; max-age=${RECENTS_MAX_AGE_SECONDS}; SameSite=Lax`;
  notifyRecents();
}

interface AirportEntry {
  iata: string;
  name: string;
  cityName: string;
  countryCode: string;
  timeZone: string;
  search: {
    iata: string;
    city: string;
    name: string;
    country: string;
  };
}

interface OptionGroup {
  key: string;
  label: string | null;
  items: AirportEntry[];
}

const regionNames =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

/** "EG" -> "Egypt"; falls back to the code if the runtime has no name. */
function countryName(code: string): string {
  try {
    return regionNames?.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export interface AirportPickerProps {
  label: string;
  /** Selected IATA code. */
  value?: string;
  onChange: (iata: string) => void;
  placeholder?: string;
  /** Picks the leading icon: departure or arrival. */
  direction?: 'from' | 'to';
  appearance?: 'bar' | 'field';
  /** Controlled open state so a parent can chain From -> To -> Dates. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** IATA code to hide (e.g. the other end of the route). */
  exclude?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/**
 * FLT-02 / GEN-12: the Itinera airport picker. A `PickerField` trigger opens a
 * `PickerSurface` holding a keyboard listbox: recent chips when the query is
 * empty, otherwise a ranked, accent-insensitive search over every airport page
 * (shared with `AirportCombobox` through the `['reference','airports']` cache).
 */
export function AirportPicker({
  label,
  value,
  onChange,
  placeholder = 'City or airport',
  direction = 'from',
  appearance = 'field',
  open,
  onOpenChange,
  exclude,
  invalid,
  describedBy,
  disabled,
  id,
  className,
}: AirportPickerProps) {
  const listId = React.useId();
  const inputId = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : uncontrolledOpen;

  const [query, setQuery] = React.useState('');
  const [activeIndex, setActiveIndex] = React.useState(-1);

  // Recents are external (cookie) state; the store keeps SSR and hydration in sync.
  const recentsCookie = React.useSyncExternalStore(
    subscribeRecents,
    getRecentsSnapshot,
    getRecentsServerSnapshot,
  );
  const recentCodes = React.useMemo(() => parseRecentCodes(recentsCookie), [recentsCookie]);

  // Opening starts a fresh query; reset in the handler, never in an effect.
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (next) {
        setQuery('');
        setActiveIndex(-1);
      }
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const airportsQuery = useQuery({
    queryKey: ['reference', 'airports'],
    queryFn: () => fetchAllPages<AirportRow>('/api/airports'),
    staleTime: REFERENCE_STALE_TIME_MS,
  });

  // City names only widen the search; a failure here must never block airports.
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

  const excluded = exclude?.trim().toUpperCase() ?? '';

  // Normalised index: built once per data change, never per keystroke.
  const entries = React.useMemo<AirportEntry[]>(() => {
    const list: AirportEntry[] = [];
    for (const airport of airportsQuery.data ?? []) {
      if (airport._id === excluded) continue;
      const cityName = cityNames.get(airport.cityId) ?? '';
      list.push({
        iata: airport._id,
        name: airport.name,
        cityName,
        countryCode: airport.countryCode,
        timeZone: airport.timeZone,
        search: {
          iata: normalize(airport._id),
          city: normalize(cityName),
          name: normalize(airport.name),
          country: normalize(airport.countryCode),
        },
      });
    }
    return list;
  }, [airportsQuery.data, cityNames, excluded]);

  const normalizedQuery = React.useMemo(() => normalize(query), [query]);

  const groups = React.useMemo<OptionGroup[]>(() => {
    const byCityThenCode = (a: AirportEntry, b: AirportEntry) =>
      a.cityName.localeCompare(b.cityName) || a.iata.localeCompare(b.iata);

    if (normalizedQuery) {
      const ranked: { entry: AirportEntry; score: number }[] = [];
      for (const entry of entries) {
        let score: number;
        if (entry.search.iata === normalizedQuery) score = 0;
        else if (entry.search.iata.startsWith(normalizedQuery)) score = 1;
        else if (entry.search.city.includes(normalizedQuery)) score = 2;
        else if (entry.search.name.includes(normalizedQuery)) score = 3;
        else if (entry.search.country.includes(normalizedQuery)) score = 4;
        else continue;
        ranked.push({ entry, score });
      }
      ranked.sort(
        (a, b) =>
          a.score - b.score ||
          a.entry.cityName.localeCompare(b.entry.cityName) ||
          a.entry.iata.localeCompare(b.entry.iata),
      );
      return [
        {
          key: 'results',
          label: null,
          items: ranked.slice(0, MAX_RENDERED_OPTIONS).map((item) => item.entry),
        },
      ];
    }

    // Browse: one group per country (alphabetical by country name), each
    // group's airports alphabetical by city.
    const byCountry = new Map<string, AirportEntry[]>();
    for (const entry of entries) {
      const bucket = byCountry.get(entry.countryCode);
      if (bucket) bucket.push(entry);
      else byCountry.set(entry.countryCode, [entry]);
    }
    const grouped: OptionGroup[] = [];
    let rendered = 0;
    const countryOrder = [...byCountry.keys()].sort((a, b) => countryName(a).localeCompare(countryName(b), 'en'));
    for (const countryCode of countryOrder) {
      if (rendered >= MAX_RENDERED_OPTIONS) break;
      const items = byCountry
        .get(countryCode)!
        .sort(byCityThenCode)
        .slice(0, MAX_RENDERED_OPTIONS - rendered);
      if (items.length === 0) continue;
      grouped.push({ key: countryCode, label: countryName(countryCode), items });
      rendered += items.length;
    }
    return grouped;
  }, [entries, normalizedQuery]);

  // Flattened render order — the keyboard cursor walks exactly this list.
  const flat = React.useMemo(() => groups.flatMap((group) => group.items), [groups]);

  const indexByIata = React.useMemo(() => {
    const map = new Map<string, number>();
    flat.forEach((entry, index) => map.set(entry.iata, index));
    return map;
  }, [flat]);

  const optionId = React.useCallback(
    (iata: string) => `${listId}-option-${iata}`,
    [listId],
  );

  const recentEntries = React.useMemo(() => {
    const byCode = new Map(entries.map((entry) => [entry.iata, entry]));
    return recentCodes
      .filter((code) => code !== excluded)
      .map((code) => ({ code, entry: byCode.get(code) }));
  }, [recentCodes, entries, excluded]);

  const select = React.useCallback(
    (iata: string) => {
      const next = [iata, ...recentCodes.filter((code) => code !== iata)].slice(
        0,
        MAX_RECENT_CODES,
      );
      writeRecentCodes(next);
      onChange(iata);
      setOpen(false);
    },
    [recentCodes, onChange, setOpen],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (flat.length === 0) return;
      const next =
        event.key === 'ArrowDown'
          ? activeIndex >= flat.length - 1
            ? 0
            : activeIndex + 1
          : activeIndex <= 0
            ? flat.length - 1
            : activeIndex - 1;
      setActiveIndex(next);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      if (flat.length > 0) setActiveIndex(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      if (flat.length > 0) setActiveIndex(flat.length - 1);
      return;
    }
    if (event.key === 'Enter') {
      const target = flat[activeIndex];
      if (target) {
        event.preventDefault();
        select(target.iata);
      }
    }
  };

  React.useEffect(() => {
    if (activeIndex < 0) return;
    const node = document.getElementById(optionId(flat[activeIndex]?.iata ?? ''));
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, flat, optionId]);

  const activeDescendant =
    activeIndex >= 0 && flat[activeIndex] ? optionId(flat[activeIndex].iata) : undefined;

  const selectedEntry = React.useMemo(
    () => entries.find((entry) => entry.iata === value),
    [entries, value],
  );
  const displayValue = selectedEntry
    ? `${selectedEntry.cityName || selectedEntry.name} (${selectedEntry.iata})`
    : value;
  const displayHint = selectedEntry?.name;

  const loading = airportsQuery.isLoading && entries.length === 0;
  const failed = airportsQuery.isError;
  const showRecents = !loading && !failed && normalizedQuery.length === 0 && recentEntries.length > 0;

  return (
    <PickerSurface
      tall
      open={isOpen}
      onOpenChange={setOpen}
      title={label}
      initialFocusRef={inputRef}
      trigger={
        <PickerField
          id={id}
          label={label}
          value={displayValue}
          hint={displayHint}
          placeholder={placeholder}
          appearance={appearance}
          invalid={invalid}
          describedBy={describedBy}
          disabled={disabled}
          className={className}
          icon={direction === 'to' ? <AirplaneLandingIcon /> : <AirplaneTakeoffIcon />}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 rounded-lg border border-input bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
          <MagnifyingGlassIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <label htmlFor={inputId} className="sr-only">
            {SEARCH_INPUT_NAME}
          </label>
          <input
            id={inputId}
            ref={inputRef}
            type="search"
            autoComplete="off"
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={listId}
            aria-activedescendant={activeDescendant}
            aria-autocomplete="list"
            placeholder="City, airport or code"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              // Typing highlights the best match so Enter picks it straight away.
              setActiveIndex(event.target.value.trim() ? 0 : -1);
            }}
            onKeyDown={handleKeyDown}
            className="h-10 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none md:text-sm"
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                setActiveIndex(-1);
                inputRef.current?.focus();
              }}
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-150 hover:bg-surface-subtle hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XIcon aria-hidden="true" className="size-4" />
            </button>
          ) : null}
        </div>

        {failed ? (
          <div className="flex flex-col items-start gap-2 py-6">
            <p className="text-sm text-muted-foreground">Could not load airports.</p>
            <Button variant="outline" size="sm" onClick={() => void airportsQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : loading ? (
          <div className="flex flex-col gap-1" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <>
            {showRecents ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <ClockCounterClockwiseIcon aria-hidden="true" className="size-3.5" />
                  Recent
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentEntries.map(({ code, entry }) => (
                    <Button
                      key={code}
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={
                        entry ? `Use ${entry.cityName || entry.name} (${code})` : `Use ${code}`
                      }
                      onClick={() => select(code)}
                    >
                      <span className="font-mono font-medium tabular-nums">{code}</span>
                      {entry?.cityName ? <span>{entry.cityName}</span> : null}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}

            <div id={listId} role="listbox" aria-label={label} className="flex flex-col gap-1">
              {flat.length === 0 ? (
                <div className="flex flex-col gap-1 px-1 py-6 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No airports match &quot;{query}&quot;
                  </p>
                  <p className="text-sm text-muted-foreground">Try a city name or a 3-letter code</p>
                </div>
              ) : (
                groups.map((group) => {
                  const rows = group.items.map((entry) => {
                    const index = indexByIata.get(entry.iata) ?? -1;
                    const active = index === activeIndex;
                    const selected = entry.iata === value;
                    return (
                      <div
                        key={entry.iata}
                        id={optionId(entry.iata)}
                        role="option"
                        aria-selected={selected}
                        data-active={active || undefined}
                        onClick={() => select(entry.iata)}
                        onMouseMove={() => setActiveIndex(index)}
                        className={cn(
                          'flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-lg px-3 py-2 outline-none',
                          active && 'bg-surface-subtle',
                        )}
                      >
                        <span className="w-12 shrink-0 font-mono text-sm font-medium tabular-nums text-foreground">
                          <HighlightedText text={entry.iata} query={query} />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-medium text-foreground">
                            <HighlightedText text={entry.cityName || entry.name} query={query} />
                          </span>
                          {entry.cityName ? (
                            <span className="truncate text-sm text-muted-foreground">
                              <HighlightedText text={entry.name} query={query} />
                            </span>
                          ) : null}
                        </span>
                        {selected ? (
                          <CheckIcon
                            aria-hidden="true"

                            className="size-4 shrink-0 text-primary"
                          />
                        ) : null}
                      </div>
                    );
                  });

                  if (!group.label) return rows;
                  return (
                    <div
                      key={group.key}
                      role="group"
                      aria-label={group.label}
                      className="flex flex-col gap-1"
                    >
                      <div className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                        {group.label}
                      </div>
                      {rows}
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </PickerSurface>
  );
}

/** Marks the matched substring with weight only — no colour change. */
function HighlightedText({ text, query }: { text: string; query: string }) {
  const range = React.useMemo(() => findMatch(text, query), [text, query]);
  if (!range) return <>{text}</>;
  const points = Array.from(text);
  const [start, end] = range;
  return (
    <>
      {points.slice(0, start).join('')}
      <span className="font-semibold text-foreground">{points.slice(start, end).join('')}</span>
      {points.slice(end).join('')}
    </>
  );
}
