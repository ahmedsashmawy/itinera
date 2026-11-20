import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose, { Connection, Types } from 'mongoose';

import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';
import { HotelRecord } from '../../../src/hotel-bookings/hotel-fields';
import { addHotel, addRoom, BookingTestKit, bookingKit, clearModels, registerModels, TestModels } from './fixtures';
import { HotelSearchService } from '../../../src/hotel-bookings/search/hotel-search.service';

jest.setTimeout(120_000);

let replSet: MongoMemoryReplSet;
let conn: Connection;
let models: TestModels;
let kit: BookingTestKit;
let search: HotelSearchService;

const alice = new Types.ObjectId();
const MINUTE = 60_000;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  conn = await mongoose.createConnection(replSet.getUri('search_test')).asPromise();
  models = await registerModels(conn);
});

afterAll(async () => {
  await conn?.close();
  await replSet?.stop();
});

beforeEach(async () => {
  await clearModels(models);
  kit = bookingKit(conn, models);
  search = new HotelSearchService(models.hotels, kit.inventory, kit.timezone);
});

async function failureOf(promise: Promise<unknown>): Promise<HotelFailure> {
  try {
    await promise;
  } catch (err) {
    expect(err).toBeInstanceOf(HotelFailure);
    return err as HotelFailure;
  }
  throw new Error('expected a failure');
}

async function hold(hotel: HotelRecord, roomId: Types.ObjectId, checkIn: string, checkOut: string, now?: Date) {
  return kit.bookingService.createHold(
    alice,
    { hotelId: String(hotel._id), checkIn, checkOut, rooms: [{ roomId: String(roomId), adults: 1, childAges: [] }] },
    now,
  );
}

const stay = { checkIn: '2030-03-01', checkOut: '2030-03-04' };

describe('availableRooms (HTL-15)', () => {
  it('lists free rooms with type, beds, occupancy, nightly and total stay price, cheapest first', async () => {
    const hotel = await addHotel(models);
    await addRoom(models, hotel._id, { roomNumber: '201', type: 'suite', beds: 2, maxOccupancy: 4, pricePerNightMinor: 30_000 });
    await addRoom(models, hotel._id, { roomNumber: '101', type: 'double', beds: 1, maxOccupancy: 2, pricePerNightMinor: 12_500 });

    const page = await search.availableRooms(String(hotel._id), stay.checkIn, stay.checkOut);
    expect(page.data.map(({ id: _id, ...rest }) => rest)).toEqual([
      { roomNumber: '101', type: 'double', beds: 1, maxOccupancy: 2, pricePerNightMinor: 12_500, totalStayPriceMinor: 37_500 },
      { roomNumber: '201', type: 'suite', beds: 2, maxOccupancy: 4, pricePerNightMinor: 30_000, totalStayPriceMinor: 90_000 },
    ]);
    expect(page.meta).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });
  });

  it('does not offer a room free on only part of the stay', async () => {
    const hotel = await addHotel(models);
    const partly = await addRoom(models, hotel._id);
    const fully = await addRoom(models, hotel._id);
    await hold(hotel, partly._id, '2030-03-03', '2030-03-04');

    const page = await search.availableRooms(String(hotel._id), stay.checkIn, stay.checkOut);
    expect(page.data.map((r) => r.id)).toEqual([String(fully._id)]);
  });

  it('a lapsed hold does not hide a room', async () => {
    const hotel = await addHotel(models);
    const room = await addRoom(models, hotel._id);
    await hold(hotel, room._id, stay.checkIn, stay.checkOut, new Date(Date.now() - 20 * MINUTE));
    expect((await search.availableRooms(String(hotel._id), stay.checkIn, stay.checkOut)).data).toHaveLength(1);
  });

  it('rejects bad dates and hides a deactivated hotel', async () => {
    const hotel = await addHotel(models);
    expect((await failureOf(search.availableRooms(String(hotel._id), '2030-03-04', '2030-03-01'))).code).toBe('VALIDATION_FAILED');
    expect((await failureOf(search.availableRooms(String(hotel._id), '2020-03-01', '2020-03-02'))).code).toBe('VALIDATION_FAILED');
    const closed = await addHotel(models, { isActive: false });
    expect((await failureOf(search.availableRooms(String(closed._id), stay.checkIn, stay.checkOut))).code).toBe('NOT_FOUND');
  });
});

describe('searchHotels (HTL-11, HTL-12)', () => {
  const base = { cityId: 'cairo', ...stay, guests: 2 };

  async function hotelWith(overrides: Partial<HotelRecord>, rooms: Array<{ maxOccupancy: number; pricePerNightMinor: number }>) {
    const hotel = await addHotel(models, overrides);
    for (const room of rooms) await addRoom(models, hotel._id, room);
    return hotel;
  }

  it('lists active hotels in the city with enough free rooms, priced by the cheapest qualifying room', async () => {
    // For 3 guests in one room the 5 000 single does not qualify, so the price is 20 000.
    const a = await hotelWith({ name: 'A' }, [
      { maxOccupancy: 1, pricePerNightMinor: 5_000 },
      { maxOccupancy: 3, pricePerNightMinor: 20_000 },
    ]);
    await hotelWith({ name: 'Too small' }, [{ maxOccupancy: 2, pricePerNightMinor: 1_000 }]);
    await hotelWith({ name: 'Closed', isActive: false }, [{ maxOccupancy: 4, pricePerNightMinor: 1_000 }]);
    await hotelWith({ name: 'Elsewhere', cityId: 'giza' }, [{ maxOccupancy: 4, pricePerNightMinor: 1_000 }]);

    const page = await search.searchHotels({ ...base, guests: 3 });
    expect(page.data).toEqual([
      expect.objectContaining({ id: String(a._id), name: 'A', priceMinor: 20_000, freeRoomCount: 2, cityId: 'cairo' }),
    ]);
  });

  it('several rooms: needs that many free rooms whose combined occupancy covers the guests', async () => {
    const pair = await hotelWith({ name: 'Pair' }, [
      { maxOccupancy: 2, pricePerNightMinor: 10_000 },
      { maxOccupancy: 2, pricePerNightMinor: 10_000 },
    ]);
    await hotelWith({ name: 'One' }, [{ maxOccupancy: 4, pricePerNightMinor: 10_000 }]);
    const page = await search.searchHotels({ ...base, guests: 4, rooms: 2 });
    expect(page.data.map((h) => h.id)).toEqual([String(pair._id)]);
  });

  it('a hotel whose only room is held for part of the stay is not listed; a lapsed hold does not hide it', async () => {
    const held = await hotelWith({ name: 'Held' }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);
    const lapsed = await hotelWith({ name: 'Lapsed' }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);
    const heldRoom = await models.rooms.findOne({ hotelId: held._id }).lean();
    const lapsedRoom = await models.rooms.findOne({ hotelId: lapsed._id }).lean();
    await hold(held, heldRoom!._id, '2030-03-03', '2030-03-04');
    await hold(lapsed, lapsedRoom!._id, stay.checkIn, stay.checkOut, new Date(Date.now() - 20 * MINUTE));

    expect((await search.searchHotels(base)).data.map((h) => h.name)).toEqual(['Lapsed']);
  });

  it('applies the price filter inclusively on the qualifying price', async () => {
    await hotelWith({ name: 'Low' }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);
    await hotelWith({ name: 'Mid' }, [{ maxOccupancy: 2, pricePerNightMinor: 20_000 }]);
    await hotelWith({ name: 'High' }, [{ maxOccupancy: 2, pricePerNightMinor: 30_000 }]);
    const page = await search.searchHotels({ ...base, minPriceMinor: 10_000, maxPriceMinor: 20_000 });
    expect(page.data.map((h) => h.name)).toEqual(['Low', 'Mid']);
  });

  it('excludes unrated hotels only when a rating filter is set', async () => {
    await hotelWith({ name: 'Rated', ratingAvg: 4.5, ratingCount: 8 }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);
    await hotelWith({ name: 'Unrated' }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);
    expect((await search.searchHotels({ ...base, minRating: 1 })).data.map((h) => h.name)).toEqual(['Rated']);
    expect((await search.searchHotels(base)).data).toHaveLength(2);
  });

  it('sorts by price and by rating, both ways', async () => {
    await hotelWith({ name: 'Cheap', ratingAvg: 3, ratingCount: 1 }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);
    await hotelWith({ name: 'Dear', ratingAvg: 5, ratingCount: 1 }, [{ maxOccupancy: 2, pricePerNightMinor: 50_000 }]);
    const names = async (sort: 'price' | 'rating', order?: 'asc' | 'desc') =>
      (await search.searchHotels({ ...base, sort, order })).data.map((h) => h.name);

    expect(await names('price')).toEqual(['Cheap', 'Dear']);
    expect(await names('price', 'desc')).toEqual(['Dear', 'Cheap']);
    expect(await names('rating')).toEqual(['Dear', 'Cheap']);
    expect(await names('rating', 'asc')).toEqual(['Cheap', 'Dear']);
  });

  it('searches by country and pages 10 at a time', async () => {
    for (let i = 0; i < 11; i++) {
      await hotelWith({ name: `H${i}`, cityId: i % 2 ? 'cairo' : 'giza' }, [{ maxOccupancy: 2, pricePerNightMinor: 1_000 * (i + 1) }]);
    }
    const second = await search.searchHotels({ countryCode: 'EG', ...stay, guests: 2, page: 2 });
    expect(second.meta).toEqual({ page: 2, limit: 10, total: 11, totalPages: 2 });
    expect(second.data.map((h) => h.name)).toEqual(['H10']);
  });

  it("leaves out a hotel where check-in is already past in its own zone, and rejects a date past everywhere", async () => {
    // At 23:00 UTC on 2030-02-28 it is already 2030-03-01 in Tokyo and still 2030-02-28 in UTC.
    const now = new Date('2030-02-28T23:00:00Z');
    await hotelWith({ name: 'Utc', timeZone: 'UTC' }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);
    await hotelWith({ name: 'Tokyo', timeZone: 'Asia/Tokyo' }, [{ maxOccupancy: 2, pricePerNightMinor: 10_000 }]);

    const page = await search.searchHotels({ ...base, checkIn: '2030-02-28', checkOut: '2030-03-02' }, now);
    expect(page.data.map((h) => h.name)).toEqual(['Utc']);

    const failure = await failureOf(search.searchHotels({ ...base, checkIn: '2030-02-20', checkOut: '2030-03-02' }, now));
    expect(failure.details[0].field).toBe('checkIn');
  });

  it('requires a city or a country, and rejects min price above max', async () => {
    expect((await failureOf(search.searchHotels({ ...stay, guests: 2 }))).code).toBe('VALIDATION_FAILED');
    const failure = await failureOf(search.searchHotels({ ...base, minPriceMinor: 5, maxPriceMinor: 1 }));
    expect(failure.details[0].field).toBe('minPriceMinor');
  });
});
