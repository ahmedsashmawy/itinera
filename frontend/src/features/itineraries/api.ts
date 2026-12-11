import { apiFetch } from '@/lib/api/client';
import type {
  ActivityInput,
  BudgetInput,
  DayInput,
  Itinerary,
  ItineraryFlightsView,
  ItineraryHotelsView,
  ItineraryListPage,
  ItineraryVisibility,
  LinkedBookingType,
  TransportCostInput,
} from './types';

/** Every P8 browser request goes through same-origin `/api/...` (ADR-0008). */

function itineraryPath(id: string, suffix = ''): string {
  return `/api/itineraries/${encodeURIComponent(id)}${suffix}`;
}

function withQuery(
  path: string,
  query: Record<string, string | number | undefined | null>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export interface ItineraryInput {
  title: string;
  countries: string[];
  startDate: string;
  visibility?: ItineraryVisibility;
}

/** ITN-03: most recently updated first; 10 rows per page. */
export function listMyItineraries(page = 1): Promise<ItineraryListPage> {
  return apiFetch<ItineraryListPage>(withQuery('/api/itineraries', { page }));
}

/** ITN-01: create a private-by-default itinerary. */
export function createItinerary(input: ItineraryInput): Promise<Itinerary> {
  return apiFetch<Itinerary>('/api/itineraries', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** ITN-03 / ITN-18: `display` re-reads the totals in another currency. */
export function getItinerary(id: string, display?: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(withQuery(itineraryPath(id), { display }));
}

/**
 * ITN-21: cookie-free public read used by the `/itineraries/public/[id]` FX
 * island. The server-rendered page itself must use `publicIsrFetch` only.
 */
export function getPublicItinerary(id: string, display?: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(
    withQuery(`/api/itineraries/public/${encodeURIComponent(id)}`, { display }),
  );
}

/** ITN-21: creates an independent private copy, attributed to the source author. */
export function clonePublicItinerary(id: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(`/api/itineraries/${encodeURIComponent(id)}/clone`, {
    method: 'POST',
  });
}

/** ITN-01 / ITN-20: never send an empty body — the backend rejects `{}`. */
export function updateItinerary(id: string, input: Partial<ItineraryInput>): Promise<Itinerary> {
  return apiFetch<Itinerary>(itineraryPath(id), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteItinerary(id: string): Promise<{ deleted: true }> {
  return apiFetch<{ deleted: true }>(itineraryPath(id), { method: 'DELETE' });
}

/* ---------------------------------------------------------- editor mutations */

export interface DayReorderInput {
  dayId: string;
  /** 1-based target order. */
  newOrder: number;
  version: number;
}

export function addDay(id: string, input: DayInput): Promise<Itinerary> {
  return apiFetch<Itinerary>(itineraryPath(id, '/days'), {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateDay(
  id: string,
  dayId: string,
  input: Partial<DayInput>,
): Promise<Itinerary> {
  return apiFetch<Itinerary>(
    itineraryPath(id, `/days/${encodeURIComponent(dayId)}`),
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export function deleteDay(id: string, dayId: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(itineraryPath(id, `/days/${encodeURIComponent(dayId)}`), {
    method: 'DELETE',
  });
}

export function reorderDays(id: string, input: DayReorderInput): Promise<Itinerary> {
  return apiFetch<Itinerary>(itineraryPath(id, '/days/reorder'), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function addActivity(
  id: string,
  dayId: string,
  input: ActivityInput,
): Promise<Itinerary> {
  return apiFetch<Itinerary>(
    itineraryPath(id, `/days/${encodeURIComponent(dayId)}/activities`),
    { method: 'POST', body: JSON.stringify(input) },
  );
}

export function updateActivity(
  activityId: string,
  input: Partial<ActivityInput>,
): Promise<Itinerary> {
  return apiFetch<Itinerary>(`/api/activities/${encodeURIComponent(activityId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteActivity(activityId: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(`/api/activities/${encodeURIComponent(activityId)}`, {
    method: 'DELETE',
  });
}

export interface ActivityImageResult {
  image: { _id: string; url: string };
  images: string[];
}

export function removeActivityImage(
  activityId: string,
  imageId: string,
): Promise<{ deleted: true; images: string[] }> {
  return apiFetch<{ deleted: true; images: string[] }>(
    `/api/activities/${encodeURIComponent(activityId)}/images/${encodeURIComponent(imageId)}`,
    { method: 'DELETE' },
  );
}

export function addBudget(
  id: string,
  dayId: string,
  input: BudgetInput,
): Promise<Itinerary> {
  return apiFetch<Itinerary>(
    itineraryPath(id, `/days/${encodeURIComponent(dayId)}/budgets`),
    { method: 'POST', body: JSON.stringify(input) },
  );
}

export function updateBudget(
  budgetId: string,
  input: Partial<BudgetInput>,
): Promise<Itinerary> {
  return apiFetch<Itinerary>(`/api/budgets/${encodeURIComponent(budgetId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteBudget(budgetId: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(`/api/budgets/${encodeURIComponent(budgetId)}`, {
    method: 'DELETE',
  });
}

export function addTransportCost(
  id: string,
  input: TransportCostInput,
): Promise<Itinerary> {
  return apiFetch<Itinerary>(itineraryPath(id, '/transport-costs'), {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateTransportCost(
  transportId: string,
  input: Partial<TransportCostInput>,
): Promise<Itinerary> {
  return apiFetch<Itinerary>(
    `/api/transport-costs/${encodeURIComponent(transportId)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export function deleteTransportCost(transportId: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(`/api/transport-costs/${encodeURIComponent(transportId)}`, {
    method: 'DELETE',
  });
}

/* ---------------------------------------------------------- ITN-27 bookings */

export interface LinkBookingInput {
  dayId: string;
  bookingType: LinkedBookingType;
  bookingId: string;
}

/** ITN-27: amount/currency come from the backend booking, never from here. */
export function linkBooking(id: string, input: LinkBookingInput): Promise<Itinerary> {
  return apiFetch<Itinerary>(itineraryPath(id, '/bookings'), {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/**
 * ITN-27: always the booking's own id — `link.bookingId`, never the embedded
 * `link._id`, which the backend ignores when pulling the link out.
 */
export function unlinkBooking(id: string, bookingId: string): Promise<Itinerary> {
  return apiFetch<Itinerary>(
    itineraryPath(id, `/bookings/${encodeURIComponent(bookingId)}`),
    { method: 'DELETE' },
  );
}

/* ------------------------------------------------------------- finder reads */

export function getItineraryHotels(
  id: string,
  query: { groupIndex: number; guests: number; rooms: number; page?: number },
): Promise<ItineraryHotelsView> {
  return apiFetch<ItineraryHotelsView>(withQuery(itineraryPath(id, '/hotels'), query));
}

export interface ItineraryFlightQuery {
  originAirportId: string;
  direction?: 'one_way' | 'round_trip';
  outboundDate?: string;
  returnDate?: string;
  adults?: number;
  children?: number;
  infants?: number;
  cabinClass?: string;
  page?: number;
  returnPage?: number;
}

export function getItineraryFlights(
  id: string,
  query: ItineraryFlightQuery,
): Promise<ItineraryFlightsView> {
  const oneWay = query.direction === 'one_way';
  // FLT-11: `passengers` overrides adults + children, so derive it whenever
  // either count is supplied and never send empty query params.
  const passengers =
    query.adults !== undefined || query.children !== undefined
      ? (query.adults ?? 0) + (query.children ?? 0)
      : undefined;

  return apiFetch<ItineraryFlightsView>(
    withQuery(itineraryPath(id, '/flights'), {
      originAirportId: query.originAirportId,
      direction: query.direction,
      outboundDate: query.outboundDate,
      returnDate: oneWay ? undefined : query.returnDate,
      passengers,
      adults: query.adults,
      children: query.children,
      infants: query.infants,
      cabinClass: query.cabinClass,
      page: query.page,
      returnPage: oneWay ? undefined : query.returnPage,
    }),
  );
}
