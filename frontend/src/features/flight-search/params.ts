import {
  CABIN_CLASSES,
  FLIGHT_SORTS,
  type CabinClass,
  type FlightSearchInput,
  type FlightSelection,
  type FlightSort,
} from './types';

export type RawSearchParams = Record<string, string | string[] | undefined>;

const IATA = /^[A-Za-z]{3}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PASSENGERS = 9;
const MAX_PAGE = 1_000_000;

function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function readIata(value: string | undefined): string {
  const trimmed = (value ?? '').trim().toUpperCase();
  return IATA.test(trimmed) ? trimmed : '';
}

function readDate(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  return ISO_DATE.test(trimmed) ? trimmed : '';
}

function readCount(value: string | undefined, fallback: number, min: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min) return fallback;
  return Math.min(MAX_PASSENGERS, parsed);
}

/**
 * Pagination is not capped by the passenger count: `page` only has to be a
 * positive integer a result page could exist on.
 */
function readPage(value: string | undefined): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return 1;
  return Math.min(MAX_PAGE, parsed);
}

function readPrice(value: string | undefined): number | null {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) return null;
  return parsed;
}

function readCabinClass(value: string | undefined): CabinClass | '' {
  return (CABIN_CLASSES as readonly string[]).includes(value ?? '')
    ? (value as CabinClass)
    : '';
}

function readSort(value: string | undefined): FlightSort {
  return (FLIGHT_SORTS as readonly string[]).includes(value ?? '')
    ? (value as FlightSort)
    : 'price';
}

/**
 * Keeps the composition the backend enforces (`FLT-12`): at most nine
 * passengers and never more infants than adults. The URL is user-editable, so
 * a hand-written link cannot push the page into an invalid search.
 */
function clampComposition(adults: number, children: number, infants: number) {
  const nextAdults = Math.max(1, Math.min(MAX_PASSENGERS, adults));
  let remaining = MAX_PASSENGERS - nextAdults;
  const nextChildren = Math.min(children, remaining);
  remaining -= nextChildren;
  const nextInfants = Math.min(infants, remaining, nextAdults);
  return { adults: nextAdults, children: nextChildren, infants: nextInfants };
}

export function readSearchInput(raw: RawSearchParams): FlightSearchInput {
  const counts = clampComposition(
    readCount(single(raw.adults), 1, 1),
    readCount(single(raw.children), 0, 0),
    readCount(single(raw.infants), 0, 0),
  );
  return {
    departureAirportId: readIata(single(raw.departureAirportId)),
    arrivalAirportId: readIata(single(raw.arrivalAirportId)),
    departureDate: readDate(single(raw.departureDate)),
    returnDate: readDate(single(raw.returnDate)),
    ...counts,
    cabinClass: readCabinClass(single(raw.cabinClass)),
    minPriceMinor: readPrice(single(raw.minPriceMinor)),
    maxPriceMinor: readPrice(single(raw.maxPriceMinor)),
    sort: readSort(single(raw.sort)),
    page: readPage(single(raw.page)),
    returnPage: readPage(single(raw.returnPage)),
  };
}

/**
 * `FLT-15`: the bounds are inclusive and `min > max` is an error the traveler
 * sees inline before the request is sent.
 */
export function priceRangeIssue(input: FlightSearchInput): string | null {
  if (
    input.minPriceMinor !== null &&
    input.maxPriceMinor !== null &&
    input.minPriceMinor > input.maxPriceMinor
  ) {
    return 'The minimum price cannot be greater than the maximum price.';
  }
  return null;
}

export function isCompleteSearch(input: FlightSearchInput): boolean {
  return Boolean(
    input.departureAirportId && input.arrivalAirportId && input.departureDate,
  );
}

/**
 * Rewrites `?from=` / `?to=` bookmarks (`P4.md` 8) to the canonical
 * `departureAirportId` / `arrivalAirportId` pair. Returns the cleaned query, or
 * `null` when the URL already only carries canonical keys.
 */
export function aliasRedirectQuery(raw: RawSearchParams): string | null {
  const hasAlias = raw.from !== undefined || raw.to !== undefined;
  if (!hasAlias) return null;

  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'from' || key === 'to') continue;
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      next.append(key, item);
    }
  }

  const departure = readIata(single(raw.departureAirportId)) || readIata(single(raw.from));
  const arrival = readIata(single(raw.arrivalAirportId)) || readIata(single(raw.to));
  if (departure) next.set('departureAirportId', departure);
  if (arrival) next.set('arrivalAirportId', arrival);
  return next.toString();
}

/** The exact query the backend accepts; `passengers` is never sent (`P4.md` 8). */
export function buildSearchQuery(input: FlightSearchInput): URLSearchParams {
  const params = new URLSearchParams();
  params.set('departureAirportId', input.departureAirportId);
  params.set('arrivalAirportId', input.arrivalAirportId);
  params.set('departureDate', input.departureDate);
  if (input.returnDate) params.set('returnDate', input.returnDate);
  params.set('adults', String(input.adults));
  params.set('children', String(input.children));
  params.set('infants', String(input.infants));
  if (input.cabinClass) params.set('cabinClass', input.cabinClass);
  if (input.minPriceMinor !== null) params.set('minPriceMinor', String(input.minPriceMinor));
  if (input.maxPriceMinor !== null) params.set('maxPriceMinor', String(input.maxPriceMinor));
  if (input.sort !== 'price') params.set('sort', input.sort);
  if (input.page > 1) params.set('page', String(input.page));
  if (input.returnDate && input.returnPage > 1) {
    params.set('returnPage', String(input.returnPage));
  }
  return params;
}

/** `/flights?...` for the current search, used as the recovery target. */
export function resultsHref(input: FlightSearchInput): string {
  return `/flights?${buildSearchQuery(input).toString()}`;
}

export interface BookInput {
  outboundFlightId: string;
  outboundCabinId: string;
  returnFlightId: string;
  returnCabinId: string;
  adults: number;
  children: number;
  infants: number;
  /** The `/flights?...` the traveler came from, so every exit keeps criteria. */
  returnTo: string | null;
}

function readId(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  return /^[a-fA-F0-9]{24}$/.test(trimmed) ? trimmed : '';
}

export function sanitizeReturnTo(value: string | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith('/flights')) return null;
  if (value.startsWith('//')) return null;
  return value;
}

export function readBookInput(raw: RawSearchParams): BookInput | null {
  // P3's `/flights/[id]` "Select cabin" deep link hands off `?flightId=&cabinId=`;
  // the search results use the canonical `outbound*` names. Both are accepted.
  const outboundFlightId =
    readId(single(raw.outboundFlightId)) || readId(single(raw.flightId));
  const outboundCabinId =
    readId(single(raw.outboundCabinId)) || readId(single(raw.cabinId));
  const returnFlightId = readId(single(raw.returnFlightId));
  const returnCabinId = readId(single(raw.returnCabinId));
  const counts = clampComposition(
    readCount(single(raw.adults), 1, 1),
    readCount(single(raw.children), 0, 0),
    readCount(single(raw.infants), 0, 0),
  );

  if (!outboundFlightId || !outboundCabinId) return null;
  if (Boolean(returnFlightId) !== Boolean(returnCabinId)) return null;
  if (counts.adults < 1 || counts.infants > counts.adults) return null;

  return {
    outboundFlightId,
    outboundCabinId,
    returnFlightId,
    returnCabinId,
    ...counts,
    returnTo: sanitizeReturnTo(single(raw.returnTo)),
  };
}

/** The canonical `/flights/book?...` for an already-read handoff. */
export function bookHref(input: BookInput): string {
  const params = new URLSearchParams();
  params.set('outboundFlightId', input.outboundFlightId);
  params.set('outboundCabinId', input.outboundCabinId);
  if (input.returnFlightId && input.returnCabinId) {
    params.set('returnFlightId', input.returnFlightId);
    params.set('returnCabinId', input.returnCabinId);
  }
  params.set('adults', String(input.adults));
  params.set('children', String(input.children));
  params.set('infants', String(input.infants));
  if (input.returnTo) params.set('returnTo', input.returnTo);
  return `/flights/book?${params.toString()}`;
}

export function buildBookHref(selection: FlightSelection, input: FlightSearchInput): string {
  const params = new URLSearchParams();
  params.set('outboundFlightId', selection.outbound.flightId);
  params.set('outboundCabinId', selection.outboundCabin.cabinId);
  if (selection.returnFlight && selection.returnCabin) {
    params.set('returnFlightId', selection.returnFlight.flightId);
    params.set('returnCabinId', selection.returnCabin.cabinId);
  }
  params.set('adults', String(input.adults));
  params.set('children', String(input.children));
  params.set('infants', String(input.infants));
  params.set('returnTo', resultsHref(input));
  return `/flights/book?${params.toString()}`;
}
