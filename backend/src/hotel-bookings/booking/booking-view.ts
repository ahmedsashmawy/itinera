import type { Types } from 'mongoose';

import type { HotelBookingStatus } from '../hotel-booking.enums';
import type { BookedRoom } from '../schemas/hotel-booking.schema';

/** A stored booking as `lean()` returns it. */
export interface StoredBooking {
  _id: Types.ObjectId;
  reference?: string;
  userId: Types.ObjectId;
  hotelId: Types.ObjectId;
  rooms: BookedRoom[];
  checkIn: string;
  checkOut: string;
  totalMinor: number;
  status: HotelBookingStatus;
  holdExpiresAt: Date;
  policySnapshot?: {
    policyVersion: number;
    cancellationTiers: Array<{ daysBefore: number; refundPercent: number }>;
    checkInTime: string;
    checkOutTime: string;
  };
  paymentId?: Types.ObjectId;
  cancellation?: { feeMinor: number; refundPercent: number; refundId?: Types.ObjectId; at: Date };
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * HTL-20: reference, hotel, rooms, dates, guests, total and status. Dates are
 * the hotel's calendar dates; `timeZone` is returned because instants are
 * shown too (`api-conventions.md` 8).
 */
export interface HotelBookingView {
  id: string;
  reference?: string;
  status: HotelBookingStatus;
  hotel: { id: string; name?: string; timeZone?: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: Array<{
    roomId: string;
    roomNumber: string;
    pricePerNightMinor: number;
    nights: number;
    guests: { adults: number; children: number };
    subtotalMinor: number;
  }>;
  guests: { adults: number; children: number };
  totalMinor: number;
  holdExpiresAt?: Date;
  cancellation?: { feeMinor: number; refundPercent: number; refundId?: string; at: Date };
  completedAt?: Date;
  createdAt: Date;
}

export function toBookingView(
  booking: StoredBooking,
  hotel?: { name?: string; timeZone?: string },
): HotelBookingView {
  const guests = booking.rooms.reduce(
    (sum, room) => ({ adults: sum.adults + room.guests.adults, children: sum.children + room.guests.children }),
    { adults: 0, children: 0 },
  );
  return {
    id: String(booking._id),
    ...(booking.reference !== undefined && { reference: booking.reference }),
    status: booking.status,
    hotel: { id: String(booking.hotelId), name: hotel?.name, timeZone: hotel?.timeZone },
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    nights: booking.rooms[0]?.nights ?? 0,
    rooms: booking.rooms.map((room) => ({
      roomId: String(room.roomId),
      roomNumber: room.roomNumber,
      pricePerNightMinor: room.pricePerNightMinor,
      nights: room.nights,
      guests: { adults: room.guests.adults, children: room.guests.children },
      subtotalMinor: room.subtotalMinor,
    })),
    guests,
    totalMinor: booking.totalMinor,
    // Only a live hold has an expiry the client can act on.
    ...(booking.status === 'pending_payment' && { holdExpiresAt: booking.holdExpiresAt }),
    ...(booking.cancellation && {
      cancellation: {
        feeMinor: booking.cancellation.feeMinor,
        refundPercent: booking.cancellation.refundPercent,
        ...(booking.cancellation.refundId && { refundId: String(booking.cancellation.refundId) }),
        at: booking.cancellation.at,
      },
    }),
    ...(booking.completedAt && { completedAt: booking.completedAt }),
    createdAt: booking.createdAt,
  };
}
