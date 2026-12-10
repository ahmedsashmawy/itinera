import type { PageMeta } from '@/lib/api/types';

export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';
export type FlightStatus = 'scheduled' | 'departed' | 'cancelled';

export const CABIN_CLASSES: CabinClass[] = [
  'economy',
  'premium_economy',
  'business',
  'first',
];

export const CABIN_LABELS: Record<CabinClass, string> = {
  economy: 'Economy',
  premium_economy: 'Premium Economy',
  business: 'Business',
  first: 'First',
};

export const FLIGHT_STATUS_LABELS: Record<FlightStatus, string> = {
  scheduled: 'Scheduled',
  departed: 'Departed',
  cancelled: 'Cancelled',
};

export interface AirlineBaggagePolicy {
  freeBags: number;
  maxBagKg: number;
  extraBagPriceMinor: number;
  maxExtraBags: number;
}

export interface AirlineCancellationTier {
  daysBefore: number;
  refundPercent: number;
}

/** `GET /api/airlines/:id` — `AirlineView` from the airlines service. */
export interface AirlineProfile {
  id: string;
  name: string;
  code: string;
  logoUrl?: string | null;
  isActive: boolean;
  baggagePolicy?: AirlineBaggagePolicy | null;
  cancellationTiers: AirlineCancellationTier[];
  policyVersion: number;
}

export interface OperatorCabin {
  id: string;
  cabinClass: CabinClass;
  capacity: number;
  available: number;
  held: number;
  priceMinor: number;
  freeBags: number;
  maxBagKg: number;
}

/** Operator `GET /api/flights` row (uses `id` / `cabins[].id`, unlike search). */
export interface OperatorFlight {
  id: string;
  airlineId: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
  arrivalUtc: string;
  durationMin: number;
  status: FlightStatus;
  cabins: OperatorCabin[];
  departureTimeZone: string;
  arrivalTimeZone: string;
  departure: { local: string; timeZone: string };
  arrival: { local: string; timeZone: string };
}

export interface OperatorFlightsResponse {
  data: OperatorFlight[];
  meta: PageMeta;
}

export interface FlightBookingPassenger {
  name: string;
  seatNo?: string;
}

export interface FlightBookingRow {
  id: string;
  reference: string;
  status: string;
  cabinClass: CabinClass;
  passengers: FlightBookingPassenger[];
  seats: string[];
}

export interface SeatsRemainingRow {
  cabinId: string;
  cabinClass: CabinClass;
  capacity: number;
  available: number;
  held: number;
  booked: number;
}

export interface FlightBookingsMeta extends PageMeta {
  seatsRemaining: SeatsRemainingRow[];
}

export interface FlightBookingsResponse {
  data: FlightBookingRow[];
  meta: FlightBookingsMeta;
}

/** FLT-06 preview (`confirm: false`). */
export interface CancelFlightPreview {
  confirm: false;
  confirmedCount: number;
  holdCount: number;
  totalRefundMinor: number;
  affected: Array<{
    bookingId: string;
    reference: string;
    action: 'cancel_and_refund' | 'release_hold';
    refundMinor: number;
  }>;
}

/** FLT-06 performed cancellation (`confirm: true`). */
export interface CancelFlightResult {
  status: 'cancelled';
  cancelledCount: number;
  releasedHolds: number;
  refunds: Array<{ bookingId: string; id: string; stripeRefundId: string }>;
}
