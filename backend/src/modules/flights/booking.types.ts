import { Types } from 'mongoose';

import type { BookingStatus } from '../../common/enums/booking-status';
import type { BookingType, CabinClass, PassengerType } from './flight-vocabulary';

/**
 * The flight booking aggregate, field for field as `docs/design/data-model.md`
 * section 9 fixes it. P7 codes `POST /api/payments` against this shape, which is
 * why it lands at Gate A rather than on 18/11 (`docs/plan/P4.md` 4).
 */

/** FLT-08: the airline's terms, snapshotted per segment so a later edit cannot reprice a booking. */
export interface BaggageSnapshot {
  freeBags: number;
  maxBagKg: number;
  extraBagPriceMinor: number;
  maxExtraBags: number;
}

export interface ExtraBag {
  weightKg: number;
}

export interface FlightBookingSegment {
  flightId: Types.ObjectId;
  cabinId: Types.ObjectId;
  cabinClass: CabinClass;
  departureUtc: Date;
  arrivalUtc: Date;
  priceMinor: number;
  baggage: BaggageSnapshot;
}

export interface FlightBookingPassenger {
  name: string;
  /** Calendar date, `YYYY-MM-DD` (`api-conventions.md` 4). */
  dob: string;
  passengerType: PassengerType;
  passportNo: string;
  extraBags: ExtraBag[];
  /** `extraBags.length * baggage.extraBagPriceMinor`, for the segment the passenger flies. */
  feeMinor: number;
  seatNo?: string;
  seatAssignments?: Record<string, string>;
}

export interface PassengerCounts {
  adults: number;
  children: number;
  infants: number;
}

/** `reserve` writes this and `release` reads only this (`data-model.md` 9, `modules.md` 3). */
export interface HeldSeat {
  flightId: Types.ObjectId;
  cabinId: Types.ObjectId;
  count: number;
}

export interface CancellationTier {
  daysBefore: number;
  refundPercent: number;
}

/** OQ-5: the outbound airline's tiers, with the version they were read at. */
export interface FlightPolicySnapshot {
  policyVersion: number;
  cancellationTiers: CancellationTier[];
}

export interface FlightBookingCancellation {
  feeMinor: number;
  refundPercent: number;
  refundId?: Types.ObjectId;
  at: Date;
}

export interface ChangeHistoryEntry {
  at: Date;
  segments: Array<{
    segmentIndex: number;
    from: FlightBookingSegment;
    to: FlightBookingSegment;
  }>;
  deltaMinor: number;
  paymentId?: Types.ObjectId;
  refundId?: Types.ObjectId;
}

/**
 * FLT-27, bonus: one target per segment, so both segments move or none.
 * `paymentId` is set only for a positive delta and `refundId` only for a
 * negative one (OQ-6).
 */
export interface ChangePending {
  changeId?: string;
  targets: Array<{
    segmentIndex: number;
    targetFlightId: Types.ObjectId;
    targetCabinId: Types.ObjectId;
    count: number;
  }>;
  newSegments?: FlightBookingSegment[];
  newTotalMinor?: number;
  deltaMinor?: number;
  paymentId?: Types.ObjectId;
  refundId?: Types.ObjectId;
  expiresAt: Date;
}

export interface FlightBooking {
  /** Absent on holds, never null, issued at confirmation (OQ-3). */
  reference?: string;
  userId: Types.ObjectId;
  type: BookingType;
  segments: FlightBookingSegment[];
  passengers: FlightBookingPassenger[];
  passengerCounts: PassengerCounts;
  /** Fares at hold, rewritten with the final passenger and baggage total at completion. */
  totalMinor: number;
  status: BookingStatus;
  holdExpiresAt: Date;
  held: boolean;
  heldSeats: HeldSeat[];
  policySnapshot?: FlightPolicySnapshot;
  policyAcceptedAt?: Date;
  paymentId?: Types.ObjectId;
  cancellation?: FlightBookingCancellation;
  changeHistory: ChangeHistoryEntry[];
  changePending?: ChangePending | null;
  createdAt: Date;
  updatedAt: Date;
}

