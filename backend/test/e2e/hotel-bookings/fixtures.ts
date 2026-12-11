/**
 * Test support for the hotel booking services: model registration on a test
 * connection (P5's real hotels and rooms schemas), the real shared primitives
 * (TransactionRunner, TimezoneService, NotificationWriter), and a fake for P7's
 * payments port. The specs start the in-memory replica set themselves.
 */
import { ClientSession, Connection, Model, Types } from 'mongoose';

import { TimezoneService } from '../../../src/common/timezone/timezone.service';
import { TransactionRunner } from '../../../src/common/transactions/transaction-runner.service';
import { HotelSchema, RoomSchema } from '../../../src/database/schemas/hotel-catalog.schema';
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
import { HotelAccessService } from '../../../src/modules/hotels/hotel-access.service';
import { LocalBookingsAdapter } from '../../../src/modules/payments/adapters/local-bookings.adapter';
import { PaymentTransitionsService } from '../../../src/modules/payments/payment-transitions.service';
import type { FlightInventoryService } from '../../../src/modules/flights/inventory/flight-inventory.service';
import type { AuthContext } from '../../../src/common/auth/auth.decorators';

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
    // Typed as lean records, the shape the services inject them as.
    hotels: conn.model(HOTEL_MODEL, HotelSchema) as unknown as Model<HotelRecord>,
    rooms: conn.model(ROOM_MODEL, RoomSchema) as unknown as Model<RoomRecord>,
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
  issuedRefunds: Types.ObjectId[] = [];
  cancelledIntents: Types.ObjectId[] = [];
  failRefund = false;
  failIssueRefund = false;
  failCancelIntent = false;
  /** Runs when the refund is sent, so a spec can read what was committed by then. */
  onIssueRefund?: () => Promise<void>;

  async createRefund(
    input: { bookingId: Types.ObjectId; amountMinor: number },
    session: ClientSession,
  ): Promise<{ refundId: Types.ObjectId }> {
    if (!session) throw new Error('createRefund must run inside the cancel transaction');
    if (this.failRefund) throw new Error('refund store unavailable');
    this.refunds.push({ bookingId: input.bookingId, amountMinor: input.amountMinor });
    return { refundId: new Types.ObjectId() };
  }

  async issueRefund(refundId: Types.ObjectId): Promise<void> {
    await this.onIssueRefund?.();
    if (this.failIssueRefund) throw new Error('stripe unavailable');
    this.issuedRefunds.push(refundId);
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
  /**
   * HTL-17 as production runs it: the confirm transition the Stripe webhook
   * applies once a payment is verified (§6.4), with its notification, in one
   * transaction. Returns the outcome and the stored status and reference.
   */
  confirmPaid(bookingId: string): Promise<{
    outcome: 'applied' | 'moved';
    status?: string;
    reference?: string;
  }>;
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
    models.users,
  );
  // Hotel confirmations never touch flight inventory, so that slot stays empty.
  const bookingsPort = new LocalBookingsAdapter(conn, undefined as unknown as FlightInventoryService, inventory);
  // transition() reads only the bookings port and the notification writer.
  const transitions = new PaymentTransitionsService(
    transactions,
    bookingsPort,
    undefined as never,
    undefined as never,
    undefined as never,
    notifications,
  );
  const confirmPaid = async (bookingId: string) => {
    const outcome = await transactions.run((session) =>
      transitions.transition({ type: 'hotel', id: bookingId }, 'confirmed', session),
    );
    const stored = await models.bookings.findById(bookingId).lean();
    return { outcome, status: stored?.status, reference: stored?.reference };
  };
  return { models, inventory, bookingService, transactions, timezone, notifications, payments, confirmPaid };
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
    address: '1 Corniche El Nil',
    cityId: 'cairo',
    countryCode: 'EG',
    timeZone: 'UTC',
    starClass: 4,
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

/** P5's moderator check over the test models (HTL-22, HTL-26). */
export function accessService(models: TestModels): HotelAccessService {
  return new HotelAccessService(models.hotels as unknown as ConstructorParameters<typeof HotelAccessService>[0], models.users);
}

/** A moderator bound to `hotelId` (ADR-0003: providerType/providerId on the user), as the session sees them. */
export async function addModerator(models: TestModels, hotelId: Types.ObjectId): Promise<AuthContext> {
  const _id = new Types.ObjectId();
  await models.users.collection.insertOne({
    _id,
    name: 'Hotel Moderator',
    email: `${_id}@example.com`,
    status: 'active',
    role: 'moderator',
    providerType: 'hotel',
    providerId: hotelId,
  });
  return { userId: String(_id), sessionId: 'test-session', role: 'moderator', mustChangePassword: false };
}
