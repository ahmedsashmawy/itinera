/**
 * FLT-11, FLT-12, FLT-15 — the wire shapes `GET /api/flights/search` answers with.
 *
 * The generated OpenAPI schema leaves this response as `unknown`, so the flight
 * lane fixes the shape once here and every component reads it from this module.
 * Search uses `flightId` / `cabins[].cabinId`; the public detail route uses
 * `id` / `cabins[].id` (see `features/flight-bookings/types.ts`).
 */

export const CABIN_CLASSES = ['economy', 'premium_economy', 'business', 'first'] as const;
export type CabinClass = (typeof CABIN_CLASSES)[number];

export const FLIGHT_SORTS = ['price', 'duration', 'departure'] as const;
export type FlightSort = (typeof FLIGHT_SORTS)[number];

export interface SearchCabin {
  cabinId: string;
  cabinClass: CabinClass;
  priceMinor: number;
  available: number;
  freeBags: number;
  maxBagKg: number;
}

export interface SearchFlight {
  flightId: string;
  airlineId: string;
  airlineName: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
  arrivalUtc: string;
  durationMin: number;
  /** IANA zone of the departure airport. */
  timeZone: string;
  /** IANA zone of the arrival airport. */
  arrivalTimeZone: string;
  cabins: SearchCabin[];
}

export interface FlightSearchMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface FlightSearchResponse {
  data: SearchFlight[];
  meta: FlightSearchMeta;
  /** Present only for a round-trip search (`FLT-12`). */
  returnData?: SearchFlight[];
  returnMeta?: FlightSearchMeta;
}

/** The typed, URL-derived search the page and the bar both read. */
export interface FlightSearchInput {
  departureAirportId: string;
  arrivalAirportId: string;
  departureDate: string;
  returnDate: string;
  adults: number;
  children: number;
  infants: number;
  cabinClass: CabinClass | '';
  minPriceMinor: number | null;
  maxPriceMinor: number | null;
  sort: FlightSort;
  page: number;
  returnPage: number;
}

export interface FlightSelection {
  outbound: SearchFlight;
  outboundCabin: SearchCabin;
  returnFlight?: SearchFlight;
  returnCabin?: SearchCabin;
}
