import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose, { Connection, Types } from 'mongoose';

import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';
import { accessService, addHotel, addModerator, addRoom, addUser, BookingTestKit, bookingKit, clearModels, registerModels, TestModels } from './fixtures';
import { HotelReservationsService } from '../../../src/hotel-bookings/booking/reservations.service';

jest.setTimeout(120_000);

let replSet: MongoMemoryReplSet;
let conn: Connection;
let models: TestModels;
let kit: BookingTestKit;
let reservations: HotelReservationsService;

const alice = new Types.ObjectId();
const bob = new Types.ObjectId();
const MINUTE = 60_000;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  conn = await mongoose.createConnection(replSet.getUri('reservations_test')).asPromise();
  models = await registerModels(conn);
});

afterAll(async () => {
  await conn?.close();
  await replSet?.stop();
});

beforeEach(async () => {
  await clearModels(models);
  kit = bookingKit(conn, models);
  reservations = new HotelReservationsService(models.bookings, models.hotels, models.users, kit.bookingService, kit.timezone, accessService(models));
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

async function book(
  userId: Types.ObjectId,
  hotelId: Types.ObjectId,
  checkIn: string,
  checkOut: string,
  opts: { confirm?: boolean; now?: Date } = {},
) {
  const room = await addRoom(models, hotelId);
  const view = await kit.bookingService.createHold(
    userId,
    { hotelId: String(hotelId), checkIn, checkOut, rooms: [{ roomId: String(room._id), adults: 2, childAges: [] }] },
    opts.now,
  );
  if (opts.confirm !== false) await kit.bookingService.confirmAfterPayment(view.id, new Types.ObjectId());
  return view.id;
}

describe('listMine (HTL-20)', () => {
  it('groups Upcoming, Past (completed and expired) and Cancelled, in a useful order', async () => {
    const hotel = await addHotel(models);
    const upcomingLater = await book(alice, hotel._id, '2030-06-01', '2030-06-03');
    const upcomingSoon = await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    const pending = await book(alice, hotel._id, '2030-07-01', '2030-07-02', { confirm: false });
    const completed = await book(alice, hotel._id, '2030-01-01', '2030-01-03');
    await kit.bookingService.completeFinishedStays(new Date('2030-02-01T00:00:00Z'));
    const expired = await book(alice, hotel._id, '2030-08-01', '2030-08-02', {
      confirm: false,
      now: new Date(Date.now() - 20 * MINUTE),
    });
    await kit.bookingService.expireLapsedHolds();
    const cancelled = await book(alice, hotel._id, '2030-09-01', '2030-09-02');
    await kit.bookingService.cancel(cancelled, alice, new Date('2030-03-01T00:00:00Z'));
    await book(bob, hotel._id, '2030-05-01', '2030-05-02');

    const march = new Date('2030-03-01T00:00:00Z');
    const all = await reservations.listMine(alice, {}, march);
    expect(all.data.map((b) => [b.group, b.id])).toEqual([
      ['upcoming', upcomingSoon],
      ['upcoming', upcomingLater],
      ['upcoming', pending],
      ['past', expired],
      ['past', completed],
      ['cancelled', cancelled],
    ]);
    expect(all.meta).toEqual({ page: 1, limit: 10, total: 6, totalPages: 1 });

    const past = await reservations.listMine(alice, { group: 'past' }, march);
    expect(past.data.map((b) => b.id)).toEqual([expired, completed]);
    expect(past.meta.total).toBe(2);
  });

  it('a Confirmed stay whose check-out passed shows as Past before the job completes it', async () => {
    const hotel = await addHotel(models);
    const id = await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    const { data } = await reservations.listMine(alice, {}, new Date('2030-05-04T00:00:00Z'));
    expect(data).toMatchObject([{ id, group: 'past', status: 'confirmed' }]);
  });

  it('each item carries reference, hotel, rooms, dates, guests, total and status', async () => {
    const hotel = await addHotel(models, { name: 'Nile View' });
    await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    const [item] = (await reservations.listMine(alice, {}, new Date('2030-03-01T00:00:00Z'))).data;
    expect(item).toMatchObject({
      status: 'confirmed',
      hotel: { id: String(hotel._id), name: 'Nile View', timeZone: 'UTC' },
      checkIn: '2030-05-01',
      checkOut: '2030-05-03',
      nights: 2,
      guests: { adults: 2, children: 0 },
      totalMinor: 20_000,
    });
    expect(item.reference).toMatch(/^HB-/);
    expect(item.rooms).toHaveLength(1);
  });

  it('pages 10 at a time (GEN-05); a page past the end is data [] with meta', async () => {
    const hotel = await addHotel(models);
    for (let day = 1; day <= 12; day++) {
      const d = (n: number) => String(n).padStart(2, '0');
      await book(alice, hotel._id, `2030-05-${d(day)}`, `2030-05-${d(day + 1)}`, { confirm: false });
    }
    const now = new Date('2030-03-01T00:00:00Z');
    expect((await reservations.listMine(alice, { page: 1 }, now)).data).toHaveLength(10);
    expect((await reservations.listMine(alice, { page: 2 }, now)).meta).toEqual({ page: 2, limit: 10, total: 12, totalPages: 2 });
    expect((await reservations.listMine(alice, { page: 3 }, now)).data).toEqual([]);
  });
});

describe('getMine (HTL-20, HTL-17, HTL-21)', () => {
  it('returns full details with the cancellation preview for a Confirmed booking', async () => {
    const hotel = await addHotel(models);
    const id = await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    const details = await reservations.getMine(id, alice, new Date('2030-04-01T00:00:00Z'));
    expect(details.id).toBe(id);
    expect(details.cancellationPreview).toMatchObject({ allowed: true, refundPercent: 100, refundMinor: 20_000 });
  });

  it('has no preview for a booking that is not Confirmed', async () => {
    const hotel = await addHotel(models);
    const id = await book(alice, hotel._id, '2030-05-01', '2030-05-03', { confirm: false });
    expect((await reservations.getMine(id, alice)).cancellationPreview).toBeUndefined();
  });

  it("another user's booking is NOT_FOUND", async () => {
    const hotel = await addHotel(models);
    const id = await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    expect((await failureOf(reservations.getMine(id, bob))).code).toBe('NOT_FOUND');
  });
});

describe('listForHotel (HTL-22)', () => {
  it('a moderator of another hotel is refused', async () => {
    const hotel = await addHotel(models);
    const other = await addHotel(models);
    const otherModerator = await addModerator(models, other._id);
    // P5's HotelAccessService raises AppError, not HotelFailure.
    await expect(reservations.listForHotel(String(hotel._id), otherModerator)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    const guest = { ...otherModerator, userId: String(alice), role: 'user' as const };
    await expect(reservations.listForHotel(String(hotel._id), guest)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('an unknown hotel is NOT_FOUND before ownership is judged', async () => {
    const hotel = await addHotel(models);
    const mod = await addModerator(models, hotel._id);
    await expect(reservations.listForHotel(String(new Types.ObjectId()), mod)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('names the guest, and shows a deactivated guest as "Deleted user" without an email (ACC-12)', async () => {
    const hotel = await addHotel(models);
    await addUser(models, { _id: alice, name: 'Nour Hassan' });
    await addUser(models, { _id: bob, name: 'Omar Adel', status: 'deactivated' });
    await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    await book(bob, hotel._id, '2030-06-01', '2030-06-03');

    const guests = (await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id))).data.map((r) => r.guest);
    expect(guests).toEqual([
      { userId: String(alice), name: 'Nour Hassan', email: `${alice}@example.com` },
      { userId: String(bob), name: 'Deleted user' },
    ]);
  });

  it("shows guest, dates, rooms and status of this hotel's reservations only", async () => {
    const hotel = await addHotel(models);
    const other = await addHotel(models);
    const id = await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    await book(bob, other._id, '2030-05-01', '2030-05-03');

    const page = await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id));
    expect(page.meta).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
    expect(page.data[0]).toMatchObject({
      id,
      status: 'confirmed',
      guest: { userId: String(alice) },
      checkIn: '2030-05-01',
      checkOut: '2030-05-03',
    });
  });

  it('filters by status and by overlapping dates', async () => {
    const hotel = await addHotel(models);
    const may = await book(alice, hotel._id, '2030-05-01', '2030-05-03');
    const june = await book(alice, hotel._id, '2030-06-01', '2030-06-03', { confirm: false });

    const byStatus = await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id), { status: 'pending_payment' });
    expect(byStatus.data.map((r) => r.id)).toEqual([june]);

    // The May stay's last night is 05-02; it checks out on 05-03, so a range starting on 05-03 does not include it.
    const byDates = await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id), { from: '2030-05-02', to: '2030-05-31' });
    expect(byDates.data.map((r) => r.id)).toEqual([may]);
    const afterCheckout = await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id), { from: '2030-05-03', to: '2030-05-31' });
    expect(afterCheckout.data).toEqual([]);
  });

  it('pages 10 at a time, and an empty page is data [] with meta', async () => {
    const hotel = await addHotel(models);
    for (let day = 1; day <= 12; day++) {
      const d = String(day).padStart(2, '0');
      await book(alice, hotel._id, `2030-05-${d}`, `2030-05-${String(day + 1).padStart(2, '0')}`, { confirm: false });
    }
    const first = await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id), { page: 1 });
    const second = await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id), { page: 2 });
    const third = await reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id), { page: 3 });
    expect(first.data).toHaveLength(10);
    expect(second.data).toHaveLength(2);
    expect(second.meta).toEqual({ page: 2, limit: 10, total: 12, totalPages: 2 });
    expect(third).toEqual({ data: [], meta: { page: 3, limit: 10, total: 12, totalPages: 2 } });
  });

  it('rejects a reversed date range', async () => {
    const hotel = await addHotel(models);
    const failure = await failureOf(reservations.listForHotel(String(hotel._id), await addModerator(models, hotel._id), { from: '2030-06-01', to: '2030-05-01' }));
    expect(failure.code).toBe('VALIDATION_FAILED');
  });
});
