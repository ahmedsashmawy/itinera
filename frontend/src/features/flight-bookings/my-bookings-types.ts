/**
 * FLT-25, FLT-23, FLT-26 — the wire shapes this booking lane renders.
 *
 * These types live beside the P4 feature on purpose: the `/bookings` routes
 * branch off `develop` and must compile before the `/flights` search-wave PR
 * lands, so the booking feature never imports the search feature's types.
 */

export type BookingStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'completed'
  | 'expired'
  | 'cancelled';

export type BookingType = 'one_way' | 'round_trip';

export type BookingGroup = 'upcoming' | 'past' | 'cancelled';

export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';

export type PassengerType = 'adult' | 'child' | 'infant';

export type RefundStatus = 'pending' | 'refunded' | 'failed';

export interface BaggageSnapshot {
  freeBags: number;
  maxBagKg: number;
  extraBagPriceMinor: number;
  maxExtraBags: number;
}

export interface ExtraBag {
  weightKg: number;
}

/** `GET /api/flight-bookings` row; the list does not nest full segments. */
export interface FlightBookingRow {
  bookingId: string;
  reference?: string;
  type: BookingType;
  status: BookingStatus;
  group: BookingGroup;
  departureUtc?: string;
  timeZone?: string;
  flightNumber?: string;
  airlineName?: string;
  departureAirportId?: string;
  arrivalAirportId?: string;
  cabinClass?: CabinClass;
  returnDepartureUtc?: string;
  returnFlightNumber?: string;
  returnCabinClass?: CabinClass;
  totalMinor: number;
  passengerCount: number;
  passengers: string[];
}

export interface BookingSegment {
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

export interface BookingPassenger {
  name: string;
  passengerType: PassengerType;
  dob: string;
  passportNo: string;
  extraBags?: ExtraBag[];
  feeMinor: number;
  seatNo?: string | null;
  seatAssignments?: Record<string, string>;
}

export interface PassengerCounts {
  adults: number;
  children: number;
  infants: number;
}

export interface BookingCancellation {
  feeMinor: number;
  refundPercent: number;
  refundMinor?: number;
  refundId?: string;
  refundStatus?: RefundStatus;
  at: string;
}

export interface ChangeHistoryEntry {
  at: string;
  deltaMinor: number;
  paymentId?: string;
  refundId?: string;
  segments: Array<{
    segmentIndex: number;
    fromFlightId: string;
    fromCabinId: string;
    toFlightId: string;
    toCabinId: string;
  }>;
}

export interface ChangePending {
  expiresAt: string;
  deltaMinor?: number;
  newTotalMinor?: number;
  paymentId?: string;
}

/** `GET /api/flight-bookings/:id` */
export interface FlightBookingDetail {
  bookingId: string;
  reference?: string;
  type: BookingType;
  status: BookingStatus;
  holdExpiresAt: string;
  totalMinor: number;
  passengerCounts: PassengerCounts;
  passengers: BookingPassenger[];
  segments: BookingSegment[];
  cancellation?: BookingCancellation;
  changeHistory?: ChangeHistoryEntry[];
  changePending?: ChangePending;
}

/** The refund breakdown both `{ confirm: false }` and `{ confirm: true }` return. */
export interface RefundCalculation {
  bookingId: string;
  status: BookingStatus;
  preview: boolean;
  daysBefore: number;
  refundPercent: number;
  refundMinor: number;
  feeMinor: number;
  totalMinor: number;
  refundId?: string;
  refundStatus?: RefundStatus;
}
