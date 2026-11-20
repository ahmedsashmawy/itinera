import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { HOTEL_MODEL, hotelPhoto, HotelRecord, hotelSearchFilter, isHotelActive } from '../hotel-fields';
import { HotelFailure } from '../hotel-failure';
import { paginateArray, Paginated } from '../../common/pagination/pagination';
import { TimezoneService } from '../../common/timezone/timezone.service';
import { parseObjectId } from '../../common/validation/object-id';
import { RoomInventoryService } from '../inventory/room-inventory.service';
import { assertStayDates } from '../stay-dates';
import { assertSearchCriteria, rankHotels, SearchCandidate, SearchCriteria } from './hotel-search';

/** The zone furthest behind UTC: a date before its today is in the past for every hotel. */
const LATEST_ZONE = 'Etc/GMT+12';

export interface AvailableRoomView {
  id: string;
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNightMinor: number;
  /** HTL-15: nights x pricePerNightMinor. */
  totalStayPriceMinor: number;
}

export interface HotelSearchQuery extends Omit<SearchCriteria, 'rooms'> {
  /** HTL-11: default 1. */
  rooms?: number;
  cityId?: string;
  countryCode?: string;
  checkIn: string;
  checkOut: string;
  page?: number;
}

export interface HotelSearchResult {
  id: string;
  name: string;
  cityId: string;
  countryCode: string;
  /** HTL-12: nightly price of the cheapest qualifying room. */
  priceMinor: number;
  ratingAvg: number;
  ratingCount: number;
  freeRoomCount: number;
  photo?: string;
}

/**
 * HTL-11, HTL-12, HTL-15: public reads. Availability comes only from
 * `RoomInventoryService`, so "occupied" has one definition; ranking comes only
 * from the pure functions in `hotel-search.ts`.
 */
@Injectable()
export class HotelSearchService {
  constructor(
    @InjectModel(HOTEL_MODEL) private readonly hotels: Model<HotelRecord>,
    private readonly inventory: RoomInventoryService,
    private readonly timezone: TimezoneService,
  ) {}

  /** HTL-15: every room of the hotel free for the whole stay, cheapest first. */
  async availableRooms(
    hotelId: string,
    checkIn: string,
    checkOut: string,
    page?: number,
    now: Date = new Date(),
  ): Promise<Paginated<AvailableRoomView>> {
    const hotel = await this.hotels.findById(parseObjectId(hotelId, 'hotelId')).lean<HotelRecord>();
    // A deactivated hotel is hidden from search (PLAN 6), so its rooms are not listed either.
    if (!hotel || !isHotelActive(hotel)) throw HotelFailure.notFound('Hotel');

    const nights = assertStayDates(checkIn, checkOut, this.timezone.dateInZone(now, hotel.timeZone));
    const rooms = await this.inventory.availableRooms(hotel._id, checkIn, checkOut, null);
    const views = rooms
      .map((room) => ({
        id: String(room._id),
        roomNumber: room.roomNumber,
        type: room.type,
        beds: room.beds,
        maxOccupancy: room.maxOccupancy,
        pricePerNightMinor: room.pricePerNightMinor,
        totalStayPriceMinor: nights.length * room.pricePerNightMinor,
      }))
      .sort((a, b) => a.pricePerNightMinor - b.pricePerNightMinor || a.roomNumber.localeCompare(b.roomNumber));
    return paginateArray(views, page);
  }

  /**
   * HTL-11, HTL-12. Check-in "not in the past" is per hotel, in its own zone:
   * a date already past everywhere is a 400; a hotel where it is already past
   * (a zone ahead of the client's) is left out of the results.
   */
  async searchHotels(query: HotelSearchQuery, now: Date = new Date()): Promise<Paginated<HotelSearchResult>> {
    if (query.cityId === undefined && query.countryCode === undefined) {
      throw HotelFailure.validation('cityId', 'or countryCode is required');
    }
    const criteria: SearchCriteria = { ...query, rooms: query.rooms ?? 1 };
    assertSearchCriteria(criteria);
    assertStayDates(query.checkIn, query.checkOut, this.timezone.dateInZone(now, LATEST_ZONE));

    const hotels = (
      await this.hotels.find(hotelSearchFilter({ cityId: query.cityId, countryCode: query.countryCode })).lean<HotelRecord[]>()
    ).filter((hotel) => query.checkIn >= this.timezone.dateInZone(now, hotel.timeZone));
    if (hotels.length === 0) return paginateArray([], query.page);

    const freeByHotel = await this.inventory.availableRoomsByHotel(
      hotels.map((hotel) => hotel._id),
      query.checkIn,
      query.checkOut,
      null,
    );
    const byId = new Map(hotels.map((hotel) => [String(hotel._id), hotel]));
    const candidates: SearchCandidate[] = hotels.map((hotel) => ({
      hotelId: String(hotel._id),
      ratingAvg: hotel.ratingAvg,
      ratingCount: hotel.ratingCount,
      freeRooms: freeByHotel.get(String(hotel._id)) ?? [],
    }));

    const ranked = rankHotels(candidates, criteria).map((match) => {
      const hotel = byId.get(match.hotelId)!;
      const photo = hotelPhoto(hotel);
      return {
        id: match.hotelId,
        name: hotel.name,
        cityId: hotel.cityId,
        countryCode: hotel.countryCode,
        priceMinor: match.priceMinor,
        ratingAvg: match.ratingAvg,
        ratingCount: match.ratingCount,
        freeRoomCount: match.freeRoomCount,
        ...(photo !== undefined && { photo }),
      };
    });
    return paginateArray(ranked, query.page);
  }
}
