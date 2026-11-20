/**
 * Module tests for room inventory (`modules.md` 10): they call the adapter
 * directly against a real replica set, because transactions and the unique
 * index are the behaviour under test. Needs `mongodb-memory-server`.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose, { ClientSession, Connection, Model, Schema, Types } from 'mongoose';

import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';
import { HotelBookingModel, HotelBookingSchema } from '../../../src/hotel-bookings/schemas/hotel-booking.schema';
import { RoomNightModel, RoomNightSchema } from '../../../src/hotel-bookings/schemas/room-night.schema';
import { RoomInventoryService, RoomRecord } from '../../../src/hotel-bookings/inventory/room-inventory.service';

jest.setTimeout(120_000);

// Stand-in for P5's rooms schema, limited to the fields data-model.md 11 fixes.
const RoomTestSchema = new Schema({
  hotelId: { type: Schema.Types.ObjectId, required: true },
  roomNumber: String,
  type: String,
  beds: Number,
  maxOccupancy: Number,
  pricePerNightMinor: Number,
  isActive: { type: Boolean, default: true },
  availability: [{ _id: false, from: String, to: String }],
  blocked: [{ _id: false, from: String, to: String, reason: String }],
  everReserved: { type: Boolean, default: false },
});

let replSet: MongoMemoryReplSet;
let conn: Connection;
let roomNights: Model<RoomNightModel>;
let bookings: Model<HotelBookingModel>;
let rooms: Model<RoomRecord>;
let inventory: RoomInventoryService;

const hotelId = new Types.ObjectId();
const userId = new Types.ObjectId();
const MINUTE = 60_000;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  conn = await mongoose.createConnection(replSet.getUri('inventory_test')).asPromise();
  roomNights = conn.model<RoomNightModel>('RoomNight', RoomNightSchema);
  bookings = conn.model<HotelBookingModel>('HotelBooking', HotelBookingSchema);
  rooms = conn.model<RoomRecord>('Room', RoomTestSchema);
  // Collections and indexes must exist before a transaction writes to them.
  await Promise.all([roomNights.createCollection(), bookings.createCollection(), rooms.createCollection()]);
  await Promise.all([roomNights.syncIndexes(), bookings.syncIndexes()]);
  inventory = new RoomInventoryService(roomNights, bookings, rooms);
});

afterAll(async () => {
  await conn?.close();
  await replSet?.stop();
});

beforeEach(async () => {
  await Promise.all([roomNights.deleteMany({}), bookings.deleteMany({}), rooms.deleteMany({})]);
});

async function addRoom(overrides: Partial<RoomRecord> = {}): Promise<RoomRecord> {
  const doc = await rooms.create({
    hotelId,
    roomNumber: String(Math.floor(Math.random() * 1e6)),
    type: 'double',
    beds: 1,
    maxOccupancy: 2,
    pricePerNightMinor: 10_000,
    isActive: true,
    availability: [{ from: '2030-01-01', to: '2031-01-01' }],
    blocked: [],
    ...overrides,
  });
  return doc.toObject() as RoomRecord;
}

/** What the orchestration will do (PLAN.md 8.3): insert the booking, then reserve, in one transaction. */
async function hold(
  roomIds: Types.ObjectId[],
  checkIn: string,
  checkOut: string,
  holdExpiresAt = new Date(Date.now() + 10 * MINUTE),
): Promise<Types.ObjectId> {
  const session = await conn.startSession();
  try {
    return await session.withTransaction(async () => {
      const [booking] = await bookings.create(
        [
          {
            userId,
            hotelId,
            rooms: roomIds.map((roomId) => ({
              roomId,
              roomNumber: '1',
              pricePerNightMinor: 10_000,
              nights: 1,
              guests: { adults: 1, children: 0 },
              subtotalMinor: 10_000,
            })),
            checkIn,
            checkOut,
            totalMinor: 10_000 * roomIds.length,
            holdExpiresAt,
          },
        ],
        { session },
      );
      await inventory.reserve(
        booking._id,
        roomIds.map((roomId) => ({ roomId, from: checkIn, to: checkOut })),
        session,
      );
      return booking._id;
    });
  } finally {
    await session.endSession();
  }
}

async function inTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await conn.startSession();
  try {
    return await session.withTransaction(() => fn(session));
  } finally {
    await session.endSession();
  }
}

async function expectFailure(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toBeInstanceOf(HotelFailure);
  await promise.catch((err: HotelFailure) => expect(err.code).toBe(code));
}

const availableIds = async (from: string, to: string) =>
  (await inventory.availableRooms(hotelId, from, to, null)).map((r) => String(r._id));

describe('reserve', () => {
  it('2 parallel holds on one room-night yield exactly 1', async () => {
    const room = await addRoom();
    const results = await Promise.allSettled([
      hold([room._id], '2030-03-01', '2030-03-03'),
      hold([room._id], '2030-03-02', '2030-03-04'),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect((rejected.reason as HotelFailure).code).toBe('ROOM_UNAVAILABLE');
    expect(await bookings.countDocuments()).toBe(1);
    expect(await roomNights.countDocuments()).toBe(2);
  });

  it('a failed hold inserts no booking and no rows (multi-room is all-or-nothing)', async () => {
    const free = await addRoom();
    const taken = await addRoom();
    await hold([taken._id], '2030-03-02', '2030-03-03');

    await expectFailure(hold([free._id, taken._id], '2030-03-01', '2030-03-04'), 'ROOM_UNAVAILABLE');
    expect(await bookings.countDocuments()).toBe(1);
    expect(await roomNights.countDocuments({ roomId: free._id })).toBe(0);
  });

  it('refuses a room blocked on one night of the stay, and holds nothing', async () => {
    const room = await addRoom({ blocked: [{ from: '2030-03-02', to: '2030-03-03' }] });
    await expectFailure(hold([room._id], '2030-03-01', '2030-03-04'), 'ROOM_UNAVAILABLE');
    expect(await bookings.countDocuments()).toBe(0);
  });

  it("refuses a room from another hotel", async () => {
    const elsewhere = await addRoom({ hotelId: new Types.ObjectId() });
    await expectFailure(hold([elsewhere._id], '2030-03-01', '2030-03-02'), 'ROOM_UNAVAILABLE');
  });

  it('refuses a zero-night stay', async () => {
    const room = await addRoom();
    const bookingId = await hold([room._id], '2030-03-01', '2030-03-02');
    await expectFailure(
      inTransaction((s) => inventory.reserve(bookingId, [{ roomId: room._id, from: '2030-03-05', to: '2030-03-05' }], s)),
      'VALIDATION_FAILED',
    );
    expect(await roomNights.countDocuments({ date: '2030-03-05' })).toBe(0);
  });

  it('takes over a lapsed hold the sweep has not removed yet', async () => {
    const room = await addRoom();
    const lapsed = await hold([room._id], '2030-03-01', '2030-03-03', new Date(Date.now() - MINUTE));

    const fresh = await hold([room._id], '2030-03-02', '2030-03-04');
    expect(await roomNights.countDocuments({ bookingId: fresh })).toBe(2);
    // Only the overlapping lapsed night is taken over; the other is left for the sweep.
    expect((await roomNights.find({ bookingId: lapsed }).lean()).map((r) => r.date)).toEqual(['2030-03-01']);
  });

  it('marks the room as ever reserved (OQ-10)', async () => {
    const room = await addRoom();
    await hold([room._id], '2030-03-01', '2030-03-02');
    expect((await rooms.findById(room._id).lean())?.everReserved).toBe(true);
  });
});

describe('confirm', () => {
  it("a Confirmed stay's rows survive past the original hold expiry", async () => {
    const room = await addRoom();
    const bookingId = await hold([room._id], '2030-03-01', '2030-03-04', new Date(Date.now() + 1000));
    await inTransaction((s) => inventory.confirm(bookingId, s));

    const rows = await roomNights.find({ bookingId }).lean();
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.state === 'booked' && r.expiresAt === undefined)).toBe(true);
    // A later hold on the same nights still fails once the original hold time has passed.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await expectFailure(hold([room._id], '2030-03-02', '2030-03-03'), 'ROOM_UNAVAILABLE');
  });

  it('fails with HOLD_EXPIRED when another booking took a night after the hold lapsed', async () => {
    const room = await addRoom();
    const lapsed = await hold([room._id], '2030-03-01', '2030-03-03', new Date(Date.now() - MINUTE));
    await hold([room._id], '2030-03-02', '2030-03-03');

    await expectFailure(inTransaction((s) => inventory.confirm(lapsed, s)), 'HOLD_EXPIRED');
    // The transaction aborted, so the remaining night was not flipped either.
    expect(await roomNights.countDocuments({ bookingId: lapsed, state: 'booked' })).toBe(0);
  });
});

describe('release', () => {
  it('frees an expired hold', async () => {
    const room = await addRoom();
    const bookingId = await hold([room._id], '2030-03-01', '2030-03-03');
    await inTransaction(async (s) => {
      await bookings.updateOne({ _id: bookingId }, { $set: { status: 'expired' } }, { session: s });
      await inventory.release(bookingId, s);
    });
    expect(await roomNights.countDocuments()).toBe(0);
  });

  it('a cancelled reservation releases every room for every night (no partial cancellation)', async () => {
    const a = await addRoom();
    const b = await addRoom();
    const bookingId = await hold([a._id, b._id], '2030-03-01', '2030-03-03');
    await inTransaction((s) => inventory.confirm(bookingId, s));
    await inTransaction(async (s) => {
      await bookings.updateOne({ _id: bookingId }, { $set: { status: 'cancelled' } }, { session: s });
      await inventory.release(bookingId, s);
    });
    expect(await roomNights.countDocuments()).toBe(0);
    expect(await availableIds('2030-03-01', '2030-03-03')).toEqual(
      expect.arrayContaining([String(a._id), String(b._id)]),
    );
  });

  it('does not delete booked rows for a booking that is not being cancelled', async () => {
    const room = await addRoom();
    const bookingId = await hold([room._id], '2030-03-01', '2030-03-03');
    await inTransaction((s) => inventory.confirm(bookingId, s));
    await bookings.updateOne({ _id: bookingId }, { $set: { status: 'completed' } });
    await inTransaction((s) => inventory.release(bookingId, s));
    expect(await roomNights.countDocuments({ bookingId })).toBe(2);
  });
});

describe('availableRooms', () => {
  it('does not offer a room free on only part of the stay', async () => {
    const partly = await addRoom();
    const fully = await addRoom();
    await hold([partly._id], '2030-03-03', '2030-03-04');

    expect(await availableIds('2030-03-01', '2030-03-05')).toEqual([String(fully._id)]);
  });

  it('offers a room whose hold has lapsed but has not been swept', async () => {
    const room = await addRoom();
    await hold([room._id], '2030-03-01', '2030-03-03', new Date(Date.now() - MINUTE));
    expect(await availableIds('2030-03-01', '2030-03-03')).toEqual([String(room._id)]);
  });

  it('hides a room under an unexpired hold', async () => {
    const room = await addRoom();
    await hold([room._id], '2030-03-01', '2030-03-03');
    expect(await availableIds('2030-03-02', '2030-03-03')).toEqual([]);
  });

  it('leaves out deactivated rooms and rooms outside their window', async () => {
    await addRoom({ isActive: false });
    await addRoom({ availability: [{ from: '2030-01-01', to: '2030-03-02' }] });
    expect(await availableIds('2030-03-01', '2030-03-03')).toEqual([]);
  });

  it('groups by hotel for search', async () => {
    const otherHotel = new Types.ObjectId();
    const here = await addRoom();
    const there = await addRoom({ hotelId: otherHotel });
    const byHotel = await inventory.availableRoomsByHotel([hotelId, otherHotel], '2030-03-01', '2030-03-02', null);
    expect(byHotel.get(String(hotelId))?.map((r) => String(r._id))).toEqual([String(here._id)]);
    expect(byHotel.get(String(otherHotel))?.map((r) => String(r._id))).toEqual([String(there._id)]);
  });
});
