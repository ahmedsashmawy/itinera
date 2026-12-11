import { hash as hashPassword } from '@node-rs/argon2';
import { Types } from 'mongoose';

import { Agent, Harness, createAdmin, createHarness, registerUser, resetDatabase } from './harness';

describe('Provider deactivation (P2: ACC-15)', () => {
  let harness: Harness;
  let admin: Agent;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    admin = await createAdmin(harness);
  });

  it('releases open flight holds, keeps upcoming Confirmed bookings valid and notifies everyone', async () => {
    const airlineId = new Types.ObjectId();
    const flightId = new Types.ObjectId();
    const cabinId = new Types.ObjectId();
    await harness.connection.collection('airlines').insertOne({
      _id: airlineId,
      name: 'Nile Air',
      code: 'NILE',
      isActive: true,
    });
    await harness.connection.collection('flights').insertOne({
      _id: flightId,
      airlineId,
      flightNumber: 'NILE1',
      departureUtc: new Date(Date.now() + 86_400_000),
      status: 'scheduled',
      cabins: [{ _id: cabinId, cabinClass: 'economy', capacity: 10, available: 5, held: 5, priceMinor: 10000 }],
    });

    const traveller = await registerUser(harness);
    const pastTraveller = await registerUser(harness);

    const heldBookingId = new Types.ObjectId();
    await harness.connection.collection('flight_bookings').insertOne({
      _id: heldBookingId,
      userId: new Types.ObjectId(traveller.id),
      status: 'pending_payment',
      held: true,
      heldSeats: [{ flightId, cabinId, count: 2 }],
      segments: [{ flightId, cabinId, departureUtc: new Date(Date.now() + 86_400_000) }],
      totalMinor: 20000,
      createdAt: new Date(),
    });

    const confirmedId = new Types.ObjectId();
    await harness.connection.collection('flight_bookings').insertOne({
      _id: confirmedId,
      userId: new Types.ObjectId(traveller.id),
      reference: 'CONF1',
      status: 'confirmed',
      held: false,
      segments: [{ flightId, cabinId, departureUtc: new Date(Date.now() + 86_400_000) }],
      totalMinor: 20000,
      createdAt: new Date(),
    });

    const pastId = new Types.ObjectId();
    await harness.connection.collection('flight_bookings').insertOne({
      _id: pastId,
      userId: new Types.ObjectId(pastTraveller.id),
      reference: 'PAST1',
      status: 'confirmed',
      held: false,
      segments: [{ flightId, cabinId, departureUtc: new Date(Date.now() - 86_400_000) }],
      totalMinor: 20000,
      createdAt: new Date(),
    });

    const moderatorId = new Types.ObjectId();
    await harness.connection.collection('users').insertOne({
      _id: moderatorId,
      name: 'Nile Moderator',
      email: 'moderator.nile@example.com',
      passwordHash: await hashPassword('Moderator1'),
      preferredCurrency: 'USD',
      role: 'moderator',
      providerType: 'airline',
      providerId: airlineId,
      status: 'active',
      mustChangePassword: false,
      consentAcceptedAt: new Date(),
      failedLoginAttempts: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await admin
      .patch(`/api/admin/providers/airline/${airlineId.toString()}/deactivate`)
      .expect(200);
    expect(res.body).toMatchObject({ isActive: false, type: 'airline' });

    const airline = await harness.connection.collection('airlines').findOne({ _id: airlineId });
    expect(airline?.isActive).toBe(false);

    const flight = await harness.connection.collection('flights').findOne({ _id: flightId });
    expect(flight?.cabins[0]).toMatchObject({ available: 7, held: 3 });

    const expired = await harness.connection.collection('flight_bookings').findOne({ _id: heldBookingId });
    expect(expired).toMatchObject({ status: 'expired', held: false });
    const confirmed = await harness.connection.collection('flight_bookings').findOne({ _id: confirmedId });
    expect(confirmed?.status).toBe('confirmed');

    const notices = await harness.connection
      .collection('notifications')
      .find({ type: 'provider_deactivated' })
      .toArray();
    const notified = notices.map((row) => row.userId.toString());
    expect(notified).toContain(moderatorId.toString());
    expect(notified).toContain(traveller.id);
    expect(notified).not.toContain(pastTraveller.id);

    const audit = await harness.connection
      .collection('audit_logs')
      .findOne({ action: 'provider_deactivated' });
    expect(audit?.metadata).toMatchObject({ releasedHolds: 1, notifiedModerators: 1 });
  });

  it('releases hotel room-night holds and marks the hold expired', async () => {
    const hotelId = new Types.ObjectId();
    await harness.connection.collection('hotels').insertOne({
      _id: hotelId,
      name: 'Cairo Hotel',
      isActive: true,
    });
    const bookingId = new Types.ObjectId();
    await harness.connection.collection('hotel_bookings').insertOne({
      _id: bookingId,
      hotelId,
      userId: new Types.ObjectId((await registerUser(harness)).id),
      status: 'pending_payment',
      checkIn: '2026-12-01',
      checkOut: '2026-12-04',
      totalMinor: 30000,
      createdAt: new Date(),
    });
    await harness.connection.collection('room_nights').insertOne({
      _id: new Types.ObjectId(),
      roomId: new Types.ObjectId(),
      hotelId,
      bookingId,
      date: '2026-12-01',
      state: 'held',
      expiresAt: new Date(Date.now() + 600_000),
    });

    await admin
      .patch(`/api/admin/providers/hotel/${hotelId.toString()}/deactivate`)
      .expect(200);

    const expired = await harness.connection.collection('hotel_bookings').findOne({ _id: bookingId });
    expect(expired?.status).toBe('expired');
    const heldRows = await harness.connection
      .collection('room_nights')
      .countDocuments({ bookingId, state: 'held' });
    expect(heldRows).toBe(0);

    // Idempotent: a second call does not write another audit row.
    await admin
      .patch(`/api/admin/providers/hotel/${hotelId.toString()}/deactivate`)
      .expect(200);
    const audits = await harness.connection
      .collection('audit_logs')
      .countDocuments({ action: 'provider_deactivated', targetId: hotelId });
    expect(audits).toBe(1);
  });

  it('reactivates a provider and refuses an unknown provider with 404', async () => {
    const hotelId = new Types.ObjectId();
    await harness.connection.collection('hotels').insertOne({ _id: hotelId, name: 'H', isActive: false });
    const res = await admin
      .patch(`/api/admin/providers/hotel/${hotelId.toString()}/reactivate`)
      .expect(200);
    expect(res.body.isActive).toBe(true);
    // GEN-07: a real reactivation writes one audit row; a repeat is idempotent and writes none.
    await admin.patch(`/api/admin/providers/hotel/${hotelId.toString()}/reactivate`).expect(200);
    const audits = await harness.connection
      .collection('audit_logs')
      .find({ action: 'provider_reactivated', targetId: hotelId })
      .toArray();
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ targetType: 'hotel', metadata: { providerType: 'hotel' } });

    const missing = await admin
      .patch(`/api/admin/providers/airline/${new Types.ObjectId().toString()}/reactivate`)
      .expect(404);
    expect(missing.body.error).toBe('NOT_FOUND');
  });
});
