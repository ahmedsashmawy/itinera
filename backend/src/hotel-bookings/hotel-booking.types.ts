/**
 * The hotel booking aggregate as P7 (payments) and P8 (itineraries) code
 * against it — `docs/design/data-model.md` 13 and 14. No driver imports, so
 * these types can be used anywhere; ids are typed as strings on the wire.
 */
import type { HotelBookingStatus } from './hotel-booking.enums';

/** Snapshot per room, copied at hold time so later moderator edits do not change the booking. */
export interface HotelBookingRoom {
  roomId: string;
  roomNumber: string;
  pricePerNightMinor: number;
  nights: number;
  guests: { adults: number; children: number };
  /** nights x pricePerNightMinor */
  subtotalMinor: number;
}

/** OQ-5, lead decision 17/11. Written at PAY-02 acceptance. */
export interface HotelPolicySnapshot {
  policyVersion: number;
  cancellationTiers: Array<{ daysBefore: number; refundPercent: number }>;
  checkInTime: string;
  checkOutTime: string;
}

export interface HotelBookingCancellation {
  feeMinor: number;
  refundPercent: number;
  refundId?: string;
  at: Date;
}

export interface HotelBookingShape {
  id: string;
  /** OQ-3: absent until confirmation, never null. */
  reference?: string;
  userId: string;
  hotelId: string;
  rooms: HotelBookingRoom[];
  /** 'YYYY-MM-DD' in the hotel's zone; check-out exclusive. */
  checkIn: string;
  checkOut: string;
  /** Sum of the rooms' subtotalMinor, platform currency (PAY-04: no currency field). */
  totalMinor: number;
  status: HotelBookingStatus;
  holdExpiresAt: Date;
  policySnapshot?: HotelPolicySnapshot;
  policyAcceptedAt?: Date;
  paymentId?: string;
  cancellation?: HotelBookingCancellation;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewReply {
  body: string;
  moderatorId: string;
  at: Date;
}
