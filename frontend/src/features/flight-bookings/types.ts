/**
 * `FLT-19`, `FLT-21`, `FLT-22` — the hold/complete wire shapes.
 *
 * `POST /api/flight-bookings/hold` returns the seat hold; `POST
 * /api/flight-bookings` returns the same booking with passengers and the final
 * total. `GET /api/flights/:id` uses `id` / `cabins[].id`, unlike search.
 */

export type PassengerType = 'adult' | 'child' | 'infant';
export type BookingType = 'one_way' | 'round_trip';
export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';

export interface PassengerCounts {
  adults: number;
  children: number;
  infants: number;
}

export interface BaggageSnapshot {
  freeBags: number;
  maxBagKg: number;
  extraBagPriceMinor: number;
  maxExtraBags: number;
}

export interface CabinView {
  id: string;
  cabinClass: CabinClass;
  capacity: number;
  available: number;
  held: number;
  priceMinor: number;
  freeBags: number;
  maxBagKg: number;
}

export interface FlightDetail {
  id: string;
  airlineId: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
  arrivalUtc: string;
  durationMin: number;
  status: string;
  cabins: CabinView[];
  airline: {
    id: string;
    name: string;
    code: string;
    logoUrl: string | null;
    isActive: boolean;
  };
  departure: { local: string; timeZone: string };
  arrival: { local: string; timeZone: string };
  departureAirport: {
    id: string;
    name: string;
    cityId: string;
    countryCode: string;
    timeZone: string;
  };
  arrivalAirport: {
    id: string;
    name: string;
    cityId: string;
    countryCode: string;
    timeZone: string;
  };
  baggagePolicy?: BaggageSnapshot;
}

export interface HoldSegment {
  flightId: string;
  flightNumber?: string;
  airlineName?: string;
  departureAirportId?: string;
  arrivalAirportId?: string;
  durationMin?: number;
  cabinId: string;
  cabinClass: CabinClass;
  departureUtc: string;
  arrivalUtc: string;
  departureTimeZone: string;
  arrivalTimeZone: string;
  priceMinor: number;
  baggage: BaggageSnapshot;
}

export interface HoldResult {
  bookingId: string;
  type: BookingType;
  status: string;
  holdExpiresAt: string;
  totalMinor: number;
  passengerCounts: PassengerCounts;
  segments: HoldSegment[];
}

export interface ExtraBag {
  weightKg: number;
}

export interface CompletedPassenger {
  name: string;
  passengerType: PassengerType;
  dob: string;
  passportNo: string;
  extraBags: ExtraBag[];
  feeMinor: number;
  seatNo?: string;
  seatAssignments?: Record<string, string>;
}

export interface CompletedBooking {
  bookingId: string;
  reference?: string;
  type: BookingType;
  status: string;
  holdExpiresAt: string;
  totalMinor: number;
  passengerCounts: PassengerCounts;
  passengers: CompletedPassenger[];
  segments: HoldSegment[];
}

export interface PassengerFareRequest {
  passengerType: PassengerType;
  extraBags?: ExtraBag[];
}

export interface FareLeg {
  priceMinor: number;
  baggage: BaggageSnapshot;
}
