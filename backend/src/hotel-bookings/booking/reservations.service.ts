import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import type { BookingStatus } from '../../common/enums/booking-status';
import { buildPage, pageQuery, Paginated } from '../../common/pagination/pagination';
import { TimezoneService } from '../../common/timezone/timezone.service';
import { parseObjectId } from '../../common/validation/object-id';
import { User } from '../../database/schemas/user.schema';
import { displayUserName } from '../../modules/users/user-profile';
import { CancellationQuote } from '../cancellation/refund';
import { BookingGroup } from '../hotel-booking.constants';
import { HOTEL_MODEL, hotelClock, HotelRecord } from '../hotel-fields';
import { HotelFailure } from '../hotel-failure';
import { isCalendarDate } from '../inventory/nights';
import { groupBookings } from '../lifecycle';
import { HOTEL_BOOKING_MODEL, HotelBookingModel } from '../schemas/hotel-booking.schema';
import { HotelBookingView, StoredBooking, toBookingView } from './booking-view';
import { HotelBookingService } from './hotel-booking.service';

export interface HotelReservationFilters {
  status?: BookingStatus;
  /** Stays overlapping from..to, hotel-local calendar dates, inclusive. */
  from?: string;
  to?: string;
  page?: number;
}

/** HTL-22: guest, dates, rooms and status. */
export interface HotelReservationView {
  id: string;
  reference?: string;
  status: BookingStatus;
  /** `name` is "Deleted user" for a deactivated account (ACC-12). */
  guest: { userId: string; name: string; email?: string };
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
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly bookingService: HotelBookingService,
    private readonly timezone: TimezoneService,
  ) {}

  /**
   * HTL-20: the user's bookings grouped Upcoming, Past, Cancelled
   * (`PLAN.md` 6: Expired is Past). Upcoming soonest first; Past and
   * Cancelled most recent first.
   */
  async listMine(userId: Types.ObjectId | string, now: Date = new Date()): Promise<Record<BookingGroup, HotelBookingView[]>> {
    const bookings = await this.bookings
      .find({ userId: parseObjectId(userId, 'userId') })
      .sort({ checkIn: 1, _id: 1 })
      .lean<StoredBooking[]>();
    const hotels = await this.hotelsById(bookings);

    // Hotels are never deleted (HTL-06 keeps history), so UTC is only a guard against a broken reference.
    const clockOf = (b: StoredBooking) => {
      const hotel = hotels.get(String(b.hotelId));
      return hotel ? hotelClock(hotel, b) : { timeZone: 'UTC' };
    };
    const groups = groupBookings(bookings, clockOf, now, this.timezone);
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
   * The controller (next batch) fills `assignedHotelId` from the session's providerId.
   */
  async listForHotel(
    hotelId: Types.ObjectId | string,
    assignedHotelId: Types.ObjectId | string | undefined,
    filters: HotelReservationFilters = {},
  ): Promise<Paginated<HotelReservationView>> {
    const id = parseObjectId(hotelId, 'hotelId');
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
    const window = pageQuery({ page: filters.page });
    const total = await this.bookings.countDocuments(query);
    const rows = await this.bookings
      .find(query)
      .sort({ checkIn: 1, _id: 1 })
      .skip(window.skip)
      .limit(window.limit)
      .lean<StoredBooking[]>();

    const guests = await this.guestsById(rows.map((b) => b.userId));
    return buildPage(
      rows.map((b) => ({
        id: String(b._id),
        ...(b.reference !== undefined && { reference: b.reference }),
        status: b.status,
        guest: { userId: String(b.userId), ...(guests.get(String(b.userId)) ?? { name: 'Deleted user' }) },
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        rooms: b.rooms.map((r) => ({ roomId: String(r.roomId), roomNumber: r.roomNumber, guests: r.guests })),
        totalMinor: b.totalMinor,
      })),
      total,
      window.page,
    );
  }

  /** A deactivated guest shows as "Deleted user" and without an email, like everywhere else (ACC-12). */
  private async guestsById(userIds: Types.ObjectId[]): Promise<Map<string, { name: string; email?: string }>> {
    const users = await this.users
      .find({ _id: { $in: userIds } }, { name: 1, email: 1, status: 1 })
      .lean<Array<Pick<User, 'name' | 'email' | 'status'> & { _id: Types.ObjectId }>>();
    return new Map(
      users.map((user) => [
        String(user._id),
        { name: displayUserName(user), ...(user.status !== 'deactivated' && { email: user.email }) },
      ]),
    );
  }

  private async hotelsById(bookings: StoredBooking[]): Promise<Map<string, HotelRecord>> {
    const ids = [...new Set(bookings.map((b) => String(b.hotelId)))];
    const hotels = await this.hotels.find({ _id: { $in: ids } }).lean<HotelRecord[]>();
    return new Map(hotels.map((h) => [String(h._id), h]));
  }
}
