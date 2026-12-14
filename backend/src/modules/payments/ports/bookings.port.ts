import { ClientSession, Types } from 'mongoose';
import { BookingStatus } from '../../../common/enums/booking-status';
import { BookingType } from '../../../database/schemas/payment.schema';

/**
 * P7 confirms and cancels bookings owned by P4 (`flight_bookings`) and P6
 * (`hotel_bookings`) but must never import their modules: this port is the
 * seam, and `LocalBookingsAdapter` binds to the real collections until those
 * lanes merge. `docs/design/modules.md` 6: no caller writes a booking status
 * directly, so the conditional update lives behind `transition`.
 */
export const BOOKINGS = Symbol('BOOKINGS');

export interface BookingRef {
  type: BookingType;
  id: string;
}

export interface BookingView {
  id: string;
  type: BookingType;
  userId: string;
  status: BookingStatus;
  totalMinor: number;
  reference?: string;
  policyAcceptedAt?: Date;
  holdExpiresAt?: Date;
  paymentId?: string;
  /** Flight bookings only: the legs, so PAY-02 can find the airline's policies. */
  segments?: { flightId: string }[];
  /** Hotel bookings only. */
  hotelId?: string;
  /** Flight bookings only: the completed passenger list (PAY-01 refuses an empty hold). */
  passengers?: { name: string; passengerType?: string }[];
  /** Flight bookings only: the provider policy the customer accepted, once accepted. */
  policySnapshot?: Record<string, unknown>;
}

export interface BookingTransitionResult {
  applied: boolean;
  /** The status found when the conditional update matched nothing; null if the row is gone. */
  currentStatus: BookingStatus | null;
}

export interface BookingsPort {
  find(type: BookingType, id: string, session?: ClientSession): Promise<BookingView | null>;
  /** `{ _id, status: sourceOf(to) }` -> `{ status: to }`, plus the reference on confirmation. */
  transition(
    type: BookingType,
    id: string,
    to: BookingStatus,
    session: ClientSession,
  ): Promise<BookingTransitionResult>;
  /** The booking's `paymentId`, written once the intent exists (data-model 9/13). */
  attachPayment(
    type: BookingType,
    id: string,
    paymentId: Types.ObjectId,
    session: ClientSession,
    expectedTotalMinor?: number,
  ): Promise<boolean>;
  assertFareDifferencePayable?(bookingId: string, paymentId: Types.ObjectId): Promise<void>;
  /**
   * PAY-02: store the snapshot and the timestamp on a booking that is still
   * Pending Payment. False means the status moved first (expired while the
   * customer was reading the policies).
   */
  acceptPolicies(
    type: BookingType,
    id: string,
    snapshot: Record<string, unknown>,
    acceptedAt: Date,
    session: ClientSession,
  ): Promise<BookingTransitionResult>;
  settleFlightChange(
    bookingId: string,
    paymentId: Types.ObjectId,
    session: ClientSession,
  ): Promise<{ applied: boolean; userId?: string; reference?: string }>;
  releaseFlightChange(
    bookingId: string,
    paymentId: Types.ObjectId,
    session: ClientSession,
  ): Promise<boolean>;
  isFareDifferenceSettled(bookingId: string, paymentId: Types.ObjectId): Promise<boolean>;
}
