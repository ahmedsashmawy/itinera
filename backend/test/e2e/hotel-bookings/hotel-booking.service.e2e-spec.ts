import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose, { Connection, Types } from 'mongoose';

import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';
import { HOTEL_REFERENCE_PATTERN } from '../../../src/hotel-bookings/reference';
import { addHotel, addRoom, BookingTestKit, bookingKit, clearModels, registerModels, TestModels } from './fixtures';
import { HoldInput } from '../../../src/hotel-bookings/booking/hotel-booking.service';

jest.setTimeout(120_000);

let replSet: MongoMemoryReplSet;
let conn: Connection;
let models: TestModels;
let kit: BookingTestKit;

const MINUTE = 60_000;
const alice = new Types.ObjectId();
const bob = new Types.ObjectId();

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  conn = await mongoose.createConnection(replSet.getUri('booking_service_test')).asPromise();
  models = await registerModels(conn);
});

afterAll(async () => {
  await conn?.close();
  await replSet?.stop();
});

beforeEach(async () => {
  await clearModels(models);
  kit = bookingKit(conn, models);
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

function holdInput(hotelId: Types.ObjectId, roomIds: Types.ObjectId[], checkIn: string, checkOut: string): HoldInput {
  return {
    hotelId: String(hotelId),
    checkIn,
    checkOut,
    rooms: roomIds.map((roomId) => ({ roomId: String(roomId), adults: 1, childAges: [] })),
  };
}

/** A hold created 20 minutes ago: its 10 minutes have lapsed, and the sweep has not run. */
const lapsedNow = () => new Date(Date.now() - 20 * MINUTE);

async function setup(roomCount = 1, hotelOverrides = {}) {
  const hotel = await addHotel(models, hotelOverrides);
  const rooms = [];
  for (let i = 0; i < roomCount; i++) rooms.push(await addRoom(models, hotel._id, { pricePerNightMinor: 10_000 * (i + 1) }));
  return { hotel, rooms, roomIds: rooms.map((r) => r._id) };
}

describe('createHold (HTL-16, HTL-18)', () => {
  it('2 parallel holds on the same room-night: exactly 1 succeeds', async () => {
    const { hotel, roomIds } = await setup();
    const results = await Promise.allSettled([
      kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03')),
      kit.bookingService.createHold(bob, holdInput(hotel._id, roomIds, '2030-03-02', '2030-03-04')),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect((rejected.reason as HotelFailure).code).toBe('ROOM_UNAVAILABLE');
    expect(await models.bookings.countDocuments()).toBe(1);
    expect(await models.roomNights.countDocuments()).toBe(2);
  });

  it('a failed hold inserts no booking and no room-nights', async () => {
    const { hotel, roomIds } = await setup();
    await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-02'));

    const failure = await failureOf(
      kit.bookingService.createHold(bob, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-05')),
    );
    expect(failure.code).toBe('ROOM_UNAVAILABLE');
    expect(await models.bookings.countDocuments({ userId: bob })).toBe(0);
    expect(await models.roomNights.countDocuments()).toBe(1);
  });

  it('multi-room is all-or-nothing: one room taken for one night holds nothing', async () => {
    const { hotel, roomIds } = await setup(2);
    await kit.bookingService.createHold(alice, holdInput(hotel._id, [roomIds[1]], '2030-03-02', '2030-03-03'));

    const failure = await failureOf(
      kit.bookingService.createHold(bob, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-04')),
    );
    expect(failure.code).toBe('ROOM_UNAVAILABLE');
    expect(await models.roomNights.countDocuments({ roomId: roomIds[0] })).toBe(0);
  });

  it('a room free on only part of the stay is rejected', async () => {
    const hotel = await addHotel(models);
    const room = await addRoom(models, hotel._id, { blocked: [{ from: '2030-03-03', to: '2030-03-04' }] });
    const failure = await failureOf(
      kit.bookingService.createHold(alice, holdInput(hotel._id, [room._id], '2030-03-01', '2030-03-05')),
    );
    expect(failure.code).toBe('ROOM_UNAVAILABLE');
    expect(await models.bookings.countDocuments()).toBe(0);
  });

  it('a lapsed but unswept hold does not block a new hold', async () => {
    const { hotel, roomIds } = await setup();
    await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'), lapsedNow());

    const held = await kit.bookingService.createHold(bob, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'));
    expect(held.status).toBe('pending_payment');
  });

  it.each([
    ['occupancy exceeded', { adults: 2, childAges: [5] }, '2030-03-01', 'rooms[0]'],
    ['no adult', { adults: 0, childAges: [5] }, '2030-03-01', 'rooms'],
    ['check-in in the past', { adults: 1, childAges: [] }, '2020-01-01', 'checkIn'],
  ])('%s is rejected before any write', async (_name, guests, checkIn, field) => {
    const { hotel, roomIds } = await setup();
    const input = { ...holdInput(hotel._id, roomIds, checkIn, '2030-03-03'), rooms: [{ roomId: String(roomIds[0]), ...guests }] };
    const failure = await failureOf(kit.bookingService.createHold(alice, input));
    expect(failure.code).toBe('VALIDATION_FAILED');
    expect(failure.details[0].field).toBe(field);
    expect(await models.bookings.countDocuments()).toBe(0);
    expect(await models.roomNights.countDocuments()).toBe(0);
  });

  it('a deactivated hotel cannot be booked', async () => {
    const { hotel, roomIds } = await setup(1, { isActive: false });
    const failure = await failureOf(
      kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-02')),
    );
    expect(failure.code).toBe('PROVIDER_DEACTIVATED');
  });

  it('total is the sum over rooms of nights x that room price, snapshotted at booking time', async () => {
    const { hotel, roomIds } = await setup(2); // 10 000 and 20 000 per night
    const now = new Date();
    const view = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-04'), now);

    expect(view.rooms.map((r) => r.subtotalMinor)).toEqual([30_000, 60_000]);
    expect(view.totalMinor).toBe(90_000);
    expect(view.holdExpiresAt).toEqual(new Date(now.getTime() + 10 * MINUTE));

    await models.rooms.updateOne({ _id: roomIds[0] }, { $set: { pricePerNightMinor: 99_999 } });
    const stored = await models.bookings.findById(view.id).lean();
    expect(stored?.totalMinor).toBe(90_000);
  });
});

describe('expireLapsedHolds (HTL-18)', () => {
  it('an expired hold becomes expired, its nights are free and its PaymentIntent is cancelled', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'), lapsedNow());

    expect(await kit.bookingService.expireLapsedHolds()).toBe(1);
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('expired');
    expect(await models.roomNights.countDocuments()).toBe(0);
    expect(kit.payments.cancelledIntents.map(String)).toEqual([hold.id]);
  });

  it('an unexpired hold is untouched', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'));

    expect(await kit.bookingService.expireLapsedHolds()).toBe(0);
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('pending_payment');
    expect(await models.roomNights.countDocuments()).toBe(2);
  });

  it('a booking confirmed just before the sweep is untouched (conditional update)', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'), lapsedNow());
    await kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId());

    expect(await kit.bookingService.expireHold(new Types.ObjectId(hold.id))).toBe(false);
    expect(await kit.bookingService.expireLapsedHolds()).toBe(0);
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('confirmed');
    expect(await models.roomNights.countDocuments({ state: 'booked' })).toBe(2);
  });

  it('leaves the booking for the next sweep when the PaymentIntent cannot be cancelled', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'), lapsedNow());
    kit.payments.failCancelIntent = true;

    expect(await kit.bookingService.expireLapsedHolds()).toBe(0);
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('pending_payment');

    kit.payments.failCancelIntent = false;
    expect(await kit.bookingService.expireLapsedHolds()).toBe(1);
  });
});

describe('confirmAfterPayment (HTL-17)', () => {
  it("a confirmed stay's room-nights survive past the original hold expiry, and the sweep ignores them", async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-04'));
    const paymentId = new Types.ObjectId();
    const confirmed = await kit.bookingService.confirmAfterPayment(hold.id, paymentId);

    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.reference).toMatch(HOTEL_REFERENCE_PATTERN);
    expect((await models.bookings.findById(hold.id).lean())?.paymentId).toEqual(paymentId);

    expect(await kit.bookingService.expireLapsedHolds(new Date(Date.now() + 60 * MINUTE))).toBe(0);
    const rows = await models.roomNights.find({ bookingId: new Types.ObjectId(hold.id) }).lean();
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.state === 'booked' && r.expiresAt === undefined)).toBe(true);
  });

  it('confirming an expired booking fails with HOLD_EXPIRED', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'), lapsedNow());
    await kit.bookingService.expireLapsedHolds();

    const failure = await failureOf(kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId()));
    expect(failure.code).toBe('HOLD_EXPIRED');
    expect(failure.details[0].currentStatus).toBe('expired');
  });

  it('confirming twice fails the second time and keeps the first reference', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'));
    const first = await kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId());

    const failure = await failureOf(kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId()));
    expect(failure.code).toBe('NO_HOLD');
    expect(failure.details[0].currentStatus).toBe('confirmed');
    expect((await models.bookings.findById(hold.id).lean())?.reference).toBe(first.reference);
  });

  it('fails and changes nothing when a night was taken after the hold lapsed', async () => {
    const { hotel, roomIds } = await setup();
    const lapsed = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'), lapsedNow());
    await kit.bookingService.createHold(bob, holdInput(hotel._id, roomIds, '2030-03-02', '2030-03-03'));

    const failure = await failureOf(kit.bookingService.confirmAfterPayment(lapsed.id, new Types.ObjectId()));
    expect(failure.code).toBe('HOLD_EXPIRED');
    const stored = await models.bookings.findById(lapsed.id).lean();
    expect(stored?.status).toBe('pending_payment');
    expect(stored?.reference).toBeUndefined();
    expect(await models.roomNights.countDocuments({ state: 'booked' })).toBe(0);
    expect(await models.notifications.countDocuments()).toBe(0);
  });

  it('notifies once, after commit, with the reservation details', async () => {
    const { hotel, roomIds } = await setup(2);
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'));
    const confirmed = await kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId());

    const rows = await models.notifications.find().lean();
    expect(rows.map(({ userId, type, payload }) => ({ userId, type, payload }))).toEqual([
      {
        userId: alice,
        type: 'booking_confirmed',
        payload: {
          reference: confirmed.reference,
          bookingType: 'hotel',
          bookingId: hold.id,
          status: 'confirmed',
          amountMinor: 60_000,
          effectiveDate: '2030-03-01',
        },
      },
    ]);
  });

  it('a notification failure does not undo the confirmation', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-01', '2030-03-03'));
    const notify = jest
      .spyOn(kit.notifications, 'notify')
      .mockRejectedValueOnce(new Error('notification store unavailable'));

    const confirmed = await kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId());
    expect(confirmed.status).toBe('confirmed');
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('confirmed');
    expect(notify).toHaveBeenCalledTimes(1);
    expect(await models.notifications.countDocuments()).toBe(0);
  });
});

describe('cancellation (HTL-21)', () => {
  // Tiers from the fixture: 14+ days 100%, 7+ days 50%, otherwise 0%.
  async function confirmedBooking(roomCount = 1) {
    const { hotel, roomIds } = await setup(roomCount);
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-10', '2030-03-12'));
    await kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId());
    await models.notifications.deleteMany({});
    return { hold, hotel, roomIds };
  }

  it('releases every room-night of every room and refunds per tier', async () => {
    const { hold } = await confirmedBooking(2); // total 60 000
    const { booking, refund } = await kit.bookingService.cancel(hold.id, alice, new Date('2030-03-01T12:00:00Z'));

    expect(booking.status).toBe('cancelled');
    expect(refund).toMatchObject({ allowed: true, daysRemaining: 9, refundPercent: 50, refundMinor: 30_000, feeMinor: 30_000 });
    expect(await models.roomNights.countDocuments()).toBe(0);
    expect(kit.payments.refunds).toEqual([{ bookingId: new Types.ObjectId(hold.id), amountMinor: 30_000 }]);
    const stored = await models.bookings.findById(hold.id).lean();
    expect(stored?.cancellation).toMatchObject({ feeMinor: 30_000, refundPercent: 50 });
    expect(stored?.cancellation?.refundId).toBeDefined();
    expect((await models.notifications.find().lean()).map((n) => n.type)).toEqual(['booking_cancelled']);
  });

  it('a 100% tier refunds the full total; a 0% tier creates no refund', async () => {
    const full = await confirmedBooking();
    expect((await kit.bookingService.cancel(full.hold.id, alice, new Date('2030-02-20T12:00:00Z'))).refund.refundMinor).toBe(20_000);

    await clearModels(models);
    kit = bookingKit(conn, models);
    const none = await confirmedBooking();
    const { refund } = await kit.bookingService.cancel(none.hold.id, alice, new Date('2030-03-08T12:00:00Z'));
    expect(refund).toMatchObject({ refundPercent: 0, refundMinor: 0 });
    expect(kit.payments.refunds).toEqual([]);
  });

  it('another user cannot cancel (NOT_FOUND, not revealing the booking)', async () => {
    const { hold } = await confirmedBooking();
    const failure = await failureOf(kit.bookingService.cancel(hold.id, bob, new Date('2030-03-01T12:00:00Z')));
    expect(failure.code).toBe('NOT_FOUND');
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('confirmed');
  });

  it('cancelling on the check-in day fails and changes nothing', async () => {
    const { hold } = await confirmedBooking();
    const failure = await failureOf(kit.bookingService.cancel(hold.id, alice, new Date('2030-03-10T08:00:00Z')));
    expect(failure.code).toBe('VERSION_CONFLICT');
    expect(failure.details[0].currentStatus).toBe('confirmed');
    expect(await models.roomNights.countDocuments({ state: 'booked' })).toBe(2);
  });

  it('cancelling a booking that is not confirmed fails', async () => {
    const { hotel, roomIds } = await setup();
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, '2030-03-10', '2030-03-12'));
    const failure = await failureOf(kit.bookingService.cancel(hold.id, alice, new Date('2030-03-01T12:00:00Z')));
    expect(failure.code).toBe('VERSION_CONFLICT');
    expect(failure.details[0].currentStatus).toBe('pending_payment');
  });

  it('rolls the cancellation back when the refund cannot be recorded', async () => {
    const { hold } = await confirmedBooking();
    kit.payments.failRefund = true;

    await expect(kit.bookingService.cancel(hold.id, alice, new Date('2030-02-20T12:00:00Z'))).rejects.toThrow('refund store unavailable');
    const stored = await models.bookings.findById(hold.id).lean();
    expect(stored?.status).toBe('confirmed');
    expect(stored?.cancellation).toBeUndefined();
    expect(await models.roomNights.countDocuments({ state: 'booked' })).toBe(2);
  });

  it('sends the refund to Stripe only after the cancellation has committed', async () => {
    const { hold } = await confirmedBooking();
    let committedStatus: string | undefined;
    // A read outside the transaction sees only committed data.
    kit.payments.onIssueRefund = async () => {
      committedStatus = (await models.bookings.findById(hold.id).lean())?.status;
    };

    await kit.bookingService.cancel(hold.id, alice, new Date('2030-02-20T12:00:00Z'));
    expect(committedStatus).toBe('cancelled');
    const stored = await models.bookings.findById(hold.id).lean();
    expect(kit.payments.issuedRefunds).toEqual([stored?.cancellation?.refundId]);
  });

  it('sends nothing to Stripe when the cancel transaction fails after recording the refund', async () => {
    const { hold } = await confirmedBooking();
    jest.spyOn(kit.inventory, 'release').mockRejectedValueOnce(new Error('release failed'));

    await expect(kit.bookingService.cancel(hold.id, alice, new Date('2030-02-20T12:00:00Z'))).rejects.toThrow('release failed');
    expect(kit.payments.refunds).toHaveLength(1);
    expect(kit.payments.issuedRefunds).toEqual([]);
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('confirmed');
    expect(await models.roomNights.countDocuments({ state: 'booked' })).toBe(2);
  });

  it('a Stripe failure after commit does not undo the cancellation', async () => {
    const { hold } = await confirmedBooking();
    kit.payments.failIssueRefund = true;

    const { booking } = await kit.bookingService.cancel(hold.id, alice, new Date('2030-02-20T12:00:00Z'));
    expect(booking.status).toBe('cancelled');
    expect(await models.roomNights.countDocuments()).toBe(0);
    expect((await models.notifications.find().lean()).map((n) => n.type)).toEqual(['booking_cancelled']);
  });

  it('a 0% tier sends nothing to Stripe', async () => {
    const { hold } = await confirmedBooking();
    await kit.bookingService.cancel(hold.id, alice, new Date('2030-03-08T12:00:00Z'));
    expect(kit.payments.issuedRefunds).toEqual([]);
  });

  it('the preview returns the refund and changes nothing', async () => {
    const { hold } = await confirmedBooking();
    const quote = await kit.bookingService.previewCancellation(hold.id, alice, new Date('2030-02-20T12:00:00Z'));
    expect(quote).toMatchObject({ allowed: true, refundPercent: 100, refundMinor: 20_000 });
    expect((await models.bookings.findById(hold.id).lean())?.status).toBe('confirmed');
    expect(kit.payments.refunds).toEqual([]);
  });
});

describe('completeFinishedStays (HTL-23)', () => {
  // Cairo is UTC+2 in March 2030; the hotel's check-out time is 12:00.
  async function confirmedStay(checkIn: string, checkOut: string) {
    const { hotel, roomIds } = await setup(1, { timeZone: 'Africa/Cairo', checkOutTime: '12:00' });
    const hold = await kit.bookingService.createHold(alice, holdInput(hotel._id, roomIds, checkIn, checkOut));
    await kit.bookingService.confirmAfterPayment(hold.id, new Types.ObjectId());
    return hold.id;
  }

  it('a stay that ended yesterday (hotel time) completes', async () => {
    const id = await confirmedStay('2030-03-01', '2030-03-03');
    const now = new Date('2030-03-04T08:00:00Z');
    expect(await kit.bookingService.completeFinishedStays(now)).toBe(1);
    const stored = await models.bookings.findById(id).lean();
    expect(stored?.status).toBe('completed');
    expect(stored?.completedAt).toEqual(now);
  });

  it("follows lifecycle.ts: not before the hotel's check-out time on the check-out day, then yes", async () => {
    const id = await confirmedStay('2030-03-01', '2030-03-03');
    expect(await kit.bookingService.completeFinishedStays(new Date('2030-03-03T09:59:00Z'))).toBe(0);
    expect(await kit.bookingService.completeFinishedStays(new Date('2030-03-03T10:00:00Z'))).toBe(1);
    expect((await models.bookings.findById(id).lean())?.status).toBe('completed');
  });

  it('cancelled bookings are untouched', async () => {
    const id = await confirmedStay('2030-03-01', '2030-03-03');
    await kit.bookingService.cancel(id, alice, new Date('2030-02-01T12:00:00Z'));
    expect(await kit.bookingService.completeFinishedStays(new Date('2030-03-05T00:00:00Z'))).toBe(0);
    expect((await models.bookings.findById(id).lean())?.status).toBe('cancelled');
  });
});
