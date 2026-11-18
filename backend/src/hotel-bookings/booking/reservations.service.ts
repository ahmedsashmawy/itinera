import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { CancellationQuote } from '../cancellation/refund';
import { BookingGroup, HotelBookingStatus } from '../hotel-booking.enums';
import { HOTEL_MODEL, hotelClock, HotelRecord } from '../hotel-fields';
import { HotelFailure } from '../hotel-failure';
import { toObjectId } from '../ids';
import { isCalendarDate } from '../inventory/nights';
import { groupBookings } from '../lifecycle';
import { normalizePage, Page, PAGE_SIZE, pageOf, pageSkip } from '../pagination';
import { HOTEL_BOOKING_MODEL, HotelBookingModel } from '../schemas/hotel-booking.schema';
import { HotelBookingView, StoredBooking, toBookingView } from './booking-view';
import { HotelBookingService } from './hotel-booking.service';

export interface HotelReservationFilters {
  status?: HotelBookingStatus;
  /** Stays overlapping from..to, hotel-local calendar dates, inclusive. */
  from?: string;
  to?: string;
  page?: number;
}

/** HTL-22: guest, dates, rooms and status. */
export interface HotelReservationView {
  id: string;
  reference?: string;
  status: HotelBookingStatus;
  // TODO(P1): add the guest's name and email from users once P1's schema lands.
  guest: { userId: string };
  checkIn: string;
  checkOut: string;
  rooms: Array<{ roomId: string; roomNumber: string; guests: { adults: number; children: number } }>;
  totalMinor: number;
}

/** HTL-20 and HTL-22: the read side of hotel bookings. Nothing here writes. */
@Injectable()
export class HotelReservationsService {
  constructor(
    @InjectModel(HOTEL_BOOKING_MODEL) private readonly bookings: Model<HotelBookingModel>,
    @InjectModel(HOTEL_MODEL) private readonly hotels: Model<HotelRecord>,
    private readonly bookingService: HotelBookingService,
  ) {}

  /**
   * HTL-20: the user's bookings grouped Upcoming, Past, Cancelled
   * (`PLAN.md` 6: Expired is Past). Upcoming soonest first; Past and
   * Cancelled most recent first.
   */
  async listMine(userId: Types.ObjectId | string, now: Date = new Date()): Promise<Record<BookingGroup, HotelBookingView[]>> {
    const bookings = await this.bookings
      .find({ userId: toObjectId(userId, 'userId') })
      .sort({ checkIn: 1, _id: 1 })
      .lean<StoredBooking[]>();
    const hotels = await this.hotelsById(bookings);

    // Hotels are never deleted (HTL-06 keeps history), so UTC is only a guard against a broken reference.
    const clockOf = (b: StoredBooking) => {
      const hotel = hotels.get(String(b.hotelId));
      return hotel ? hotelClock(hotel, b) : { timeZone: 'UTC' };
    };
    const groups = groupBookings(bookings, clockOf, now);
    const view = (list: StoredBooking[]) => list.map((b) => toBookingView(b, hotels.get(String(b.hotelId))));
    return {
      upcoming: view(groups.upcoming),
      past: view(groups.past.reverse()),
      cancelled: view(groups.cancelled.reverse()),
    };
  }

  /**
   * HTL-20 details, HTL-17's confirmation page, and HTL-21's refund preview for
   * a Confirmed booking. Another user's booking is NOT_FOUND (`api-conventions.md` 6).
   */
  async getMine(
    bookingId: Types.ObjectId | string,
    userId: Types.ObjectId | string,
    now: Date = new Date(),
  ): Promise<HotelBookingView & { cancellationPreview?: CancellationQuote }> {
    const booking = await this.bookingService.ownBooking(bookingId, userId, null);
    const hotel = await this.hotels.findById(booking.hotelId).lean<HotelRecord>();
    const view = toBookingView(booking, hotel ?? undefined);
    if (booking.status !== 'confirmed' || !hotel) return view;
    return { ...view, cancellationPreview: this.bookingService.quote(booking, hotel, now) };
  }

  /**
   * HTL-22: only the moderator bound to this hotel. The caller passes the
   * moderator's assigned hotel id (ADR-0003: providerId on the user).
   * TODO(P1): the controller fills `assignedHotelId` from the session.
   */
  async listForHotel(
    hotelId: Types.ObjectId | string,
    assignedHotelId: Types.ObjectId | string | undefined,
    filters: HotelReservationFilters = {},
  ): Promise<Page<HotelReservationView>> {
    const id = toObjectId(hotelId, 'hotelId');
    if (assignedHotelId === undefined || String(assignedHotelId) !== String(id)) {
      throw HotelFailure.forbidden('Only the moderator of this hotel can view its reservations.');
    }
    if (filters.from !== undefined && !isCalendarDate(filters.from)) {
      throw HotelFailure.validation('from', 'must be a YYYY-MM-DD calendar date');
    }
    if (filters.to !== undefined && !isCalendarDate(filters.to)) {
      throw HotelFailure.validation('to', 'must be a YYYY-MM-DD calendar date');
    }
    if (filters.from !== undefined && filters.to !== undefined && filters.from > filters.to) {
      throw HotelFailure.validation('from', 'cannot be after to');
    }

    // A stay overlaps from..to when it has a night on or after `from` and checks in on or before `to`.
    const query = {
      hotelId: id,
      ...(filters.status !== undefined && { status: filters.status }),
      ...(filters.from !== undefined && { checkOut: { $gt: filters.from } }),
      ...(filters.to !== undefined && { checkIn: { $lte: filters.to } }),
    };
    const page = normalizePage(filters.page);
    const total = await this.bookings.countDocuments(query);
    const rows = await this.bookings
      .find(query)
      .sort({ checkIn: 1, _id: 1 })
      .skip(pageSkip(page))
      .limit(PAGE_SIZE)
      .lean<StoredBooking[]>();

    return pageOf(
      rows.map((b) => ({
        id: String(b._id),
        ...(b.reference !== undefined && { reference: b.reference }),
        status: b.status,
        guest: { userId: String(b.userId) },
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        rooms: b.rooms.map((r) => ({ roomId: String(r.roomId), roomNumber: r.roomNumber, guests: r.guests })),
        totalMinor: b.totalMinor,
      })),
      page,
      total,
    );
  }

  private async hotelsById(bookings: StoredBooking[]): Promise<Map<string, HotelRecord>> {
    const ids = [...new Set(bookings.map((b) => String(b.hotelId)))];
    const hotels = await this.hotels.find({ _id: { $in: ids } }).lean<HotelRecord[]>();
    return new Map(hotels.map((h) => [String(h._id), h]));
  }
}
