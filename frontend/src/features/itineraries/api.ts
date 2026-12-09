import { apiFetch } from '@/lib/api/client';
import type { Itinerary, ItineraryListPage, ItineraryVisibility } from './types';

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
