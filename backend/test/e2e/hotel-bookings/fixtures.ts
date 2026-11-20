/**
 * Test support for the hotel booking services: model registration on a test
 * connection, the real shared primitives (TransactionRunner, TimezoneService,
 * NotificationWriter), stand-ins for P5's hotels and rooms schemas, and a
 * fake for P7's payments port. The specs start the in-memory replica set themselves.
 */
import { ClientSession, Connection, Model, Schema, Types } from 'mongoose';

import { TimezoneService } from '../../../src/common/timezone/timezone.service';
import { TransactionRunner } from '../../../src/common/transactions/transaction-runner.service';
import { Notification, NotificationDocument, NotificationSchema } from '../../../src/database/schemas/notification.schema';
import { User, UserSchema } from '../../../src/database/schemas/user.schema';
import { HotelBookingService } from '../../../src/hotel-bookings/booking/hotel-booking.service';
import { HOTEL_MODEL, HotelRecord } from '../../../src/hotel-bookings/hotel-fields';
import { ROOM_MODEL, RoomInventoryService, RoomRecord } from '../../../src/hotel-bookings/inventory/room-inventory.service';
import { PaymentsPort } from '../../../src/hotel-bookings/ports';
import { HOTEL_BOOKING_MODEL, HotelBookingModel, HotelBookingSchema } from '../../../src/hotel-bookings/schemas/hotel-booking.schema';
import { REVIEW_MODEL, ReviewModel, ReviewSchema } from '../../../src/hotel-bookings/schemas/review.schema';
import { ROOM_NIGHT_MODEL, RoomNightModel, RoomNightSchema } from '../../../src/hotel-bookings/schemas/room-night.schema';
import { NotificationWriter } from '../../../src/modules/notifications/notification-writer.service';

// TODO(P5): replace with P5's hotels and rooms schemas once merged. Limited to the fields data-model.md 10 and 11 fix.
const HotelTestSchema = new Schema({
  name: String,
  cityId: String,
  countryCode: String,
  timeZone: { type: String, default: 'UTC' },
  checkOutTime: String,
  isActive: { type: Boolean, default: true },
  ratingAvg: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  cancellationTiers: [{ _id: false, daysBefore: Number, refundPercent: Number }],
  photos: [String],
});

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

export interface TestModels {
  bookings: Model<HotelBookingModel>;
  roomNights: Model<RoomNightModel>;
  reviews: Model<ReviewModel>;
  hotels: Model<HotelRecord>;
  rooms: Model<RoomRecord>;
  users: Model<User>;
  notifications: Model<NotificationDocument>;
}

/** Registers every model and builds collections and indexes, which transactions need beforehand. */
export async function registerModels(conn: Connection): Promise<TestModels> {
  const models: TestModels = {
    bookings: conn.model<HotelBookingModel>(HOTEL_BOOKING_MODEL, HotelBookingSchema),
    roomNights: conn.model<RoomNightModel>(ROOM_NIGHT_MODEL, RoomNightSchema),
    reviews: conn.model<ReviewModel>(REVIEW_MODEL, ReviewSchema),
    hotels: conn.model<HotelRecord>(HOTEL_MODEL, HotelTestSchema),
    rooms: conn.model<RoomRecord>(ROOM_MODEL, RoomTestSchema),
    users: conn.model<User>(User.name, UserSchema),
    // NotificationWriter types its model as Model<NotificationDocument>, as P1's own writers.spec does.
    notifications: conn.model(Notification.name, NotificationSchema) as unknown as Model<NotificationDocument>,
  };
  for (const model of Object.values(models) as Model<unknown>[]) {
    await model.createCollection();
    await model.syncIndexes();
  }
  return models;
}

export async function clearModels(models: TestModels): Promise<void> {
  for (const model of Object.values(models) as Model<unknown>[]) await model.deleteMany({});
}

/** TODO(P7): the real payments module replaces this fake behind PAYMENTS_PORT. */
export class FakePayments implements PaymentsPort {
  refunds: Array<{ bookingId: Types.ObjectId; amountMinor: number }> = [];
  cancelledIntents: Types.ObjectId[] = [];
  failRefund = false;
  failCancelIntent = false;

  async createRefund(
    input: { bookingId: Types.ObjectId; amountMinor: number },
    session: ClientSession,
  ): Promise<{ refundId: Types.ObjectId }> {
    if (!session) throw new Error('createRefund must run inside the cancel transaction');
    if (this.failRefund) throw new Error('refund store unavailable');
    this.refunds.push({ bookingId: input.bookingId, amountMinor: input.amountMinor });
    return { refundId: new Types.ObjectId() };
  }

  async cancelPaymentIntent(bookingId: Types.ObjectId): Promise<void> {
    if (this.failCancelIntent) throw new Error('stripe unavailable');
    this.cancelledIntents.push(bookingId);
  }
}

export interface BookingTestKit {
  models: TestModels;
  inventory: RoomInventoryService;
  bookingService: HotelBookingService;
  transactions: TransactionRunner;
  timezone: TimezoneService;
  notifications: NotificationWriter;
  payments: FakePayments;
}

export function bookingKit(conn: Connection, models: TestModels): BookingTestKit {
  const inventory = new RoomInventoryService(models.roomNights, models.bookings, models.rooms);
  const transactions = new TransactionRunner(conn);
  const timezone = new TimezoneService();
  const notifications = new NotificationWriter(models.notifications);
  const payments = new FakePayments();
  const bookingService = new HotelBookingService(
    models.bookings,
    models.hotels,
    models.rooms,
    inventory,
    transactions,
    timezone,
    notifications,
    payments,
  );
  return { models, inventory, bookingService, transactions, timezone, notifications, payments };
}

export async function addUser(
  models: TestModels,
  overrides: Partial<Pick<User, 'name' | 'status'>> & { _id?: Types.ObjectId } = {},
): Promise<Types.ObjectId> {
  const _id = overrides._id ?? new Types.ObjectId();
  await models.users.collection.insertOne({
    _id,
    name: overrides.name ?? 'Nour Hassan',
    email: `${_id}@example.com`,
    status: overrides.status ?? 'active',
    role: 'user',
  });
  return _id;
}

export async function addHotel(models: TestModels, overrides: Partial<HotelRecord> = {}): Promise<HotelRecord> {
  const doc = await models.hotels.create({
    name: 'Nile View',
    cityId: 'cairo',
    countryCode: 'EG',
    timeZone: 'UTC',
    checkOutTime: '12:00',
    isActive: true,
    ratingAvg: 0,
    ratingCount: 0,
    cancellationTiers: [
      { daysBefore: 0, refundPercent: 0 },
      { daysBefore: 7, refundPercent: 50 },
      { daysBefore: 14, refundPercent: 100 },
    ],
    ...overrides,
  });
  return doc.toObject() as HotelRecord;
}

let roomCounter = 0;

export async function addRoom(
  models: TestModels,
  hotelId: Types.ObjectId,
  overrides: Partial<RoomRecord> = {},
): Promise<RoomRecord> {
  roomCounter += 1;
  const doc = await models.rooms.create({
    hotelId,
    roomNumber: String(100 + roomCounter),
    type: 'double',
    beds: 1,
    maxOccupancy: 2,
    pricePerNightMinor: 10_000,
    isActive: true,
    availability: [{ from: '2026-01-01', to: '2031-01-01' }],
    blocked: [],
    ...overrides,
  });
  return doc.toObject() as RoomRecord;
}
