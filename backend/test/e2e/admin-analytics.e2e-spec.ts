import { Types } from 'mongoose';

import { Agent, Harness, createAdmin, createHarness, registerUser, resetDatabase } from './harness';

describe('Admin bookings and analytics (P2: ACC-17, BON-01)', () => {
  let harness: Harness;
  let admin: Agent;

  const refs = (rows: Array<{ reference: string | null }>) => rows.map((row) => row.reference);

  const flightRow = (
    userId: Types.ObjectId,
    flightId: Types.ObjectId,
    reference: string,
    departureUtc: string,
    createdAt: string,
  ) => ({
    _id: new Types.ObjectId(),
    userId,
    reference,
    status: 'confirmed',
    totalMinor: 100,
    segments: [{ flightId, cabinId: new Types.ObjectId(), departureUtc: new Date(departureUtc) }],
    createdAt: new Date(createdAt),
  });

  const hotelRow = (
    userId: Types.ObjectId,
    hotelId: Types.ObjectId,
    reference: string,
    checkIn: string,
    checkOut: string,
    createdAt: string,
  ) => ({
    _id: new Types.ObjectId(),
    userId,
    reference,
    hotelId,
    status: 'completed',
    totalMinor: 100,
    checkIn,
    checkOut,
    createdAt: new Date(createdAt),
  });

  /** A fresh user plus the airline/hotel/flight rows a booking's joins need. */
  async function seedBookings(): Promise<{
    userId: Types.ObjectId;
    flightId: Types.ObjectId;
    hotelId: Types.ObjectId;
  }> {
    const user = await registerUser(harness);
    const userId = new Types.ObjectId(user.id);
    const airlineId = new Types.ObjectId();
    const hotelId = new Types.ObjectId();
    const flightId = new Types.ObjectId();

    await harness.connection
      .collection('airlines')
      .insertOne({ _id: airlineId, name: 'Nile Air', code: 'NA1', isActive: true });
    await harness.connection.collection('hotels').insertOne({ _id: hotelId, name: 'Cairo Hotel', isActive: true });
    await harness.connection.collection('flights').insertOne({ _id: flightId, airlineId, flightNumber: 'NILE1' });

    return { userId, flightId, hotelId };
  }

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    admin = await createAdmin(harness);
    const user = await registerUser(harness);
    const userId = new Types.ObjectId(user.id);
    const airlineId = new Types.ObjectId();
    const hotelId = new Types.ObjectId();
    const flightId = new Types.ObjectId();

    await harness.connection.collection('airlines').insertOne({ _id: airlineId, name: 'Nile Air', isActive: true });
    await harness.connection.collection('hotels').insertOne({ _id: hotelId, name: 'Cairo Hotel', isActive: true });
    await harness.connection.collection('flights').insertOne({ _id: flightId, airlineId, flightNumber: 'NILE1' });

    await harness.connection.collection('flight_bookings').insertOne({
      _id: new Types.ObjectId(),
      userId,
      reference: 'FLY1',
      status: 'confirmed',
      totalMinor: 25000,
      segments: [{ flightId, cabinId: new Types.ObjectId(), departureUtc: new Date(Date.now() + 86_400_000) }],
      createdAt: new Date(),
    });
    await harness.connection.collection('hotel_bookings').insertOne({
      _id: new Types.ObjectId(),
      userId,
      reference: 'HTL1',
      hotelId,
      status: 'completed',
      totalMinor: 40000,
      checkIn: '2026-11-01',
      checkOut: '2026-11-04',
      createdAt: new Date(),
    });
    await harness.connection.collection('hotel_bookings').insertOne({
      _id: new Types.ObjectId(),
      userId,
      status: 'pending_payment',
      totalMinor: 99999,
      hotelId,
      createdAt: new Date(),
    });
  });

  it('ACC-17 unions both booking kinds and filters by type and status', async () => {
    const all = await admin.get('/api/admin/bookings').expect(200);
    expect(all.body.data).toHaveLength(3);
    expect(all.body.meta).toMatchObject({ page: 1, limit: 10, total: 3 });
    expect(all.body.data.map((row: { type: string }) => row.type).sort()).toEqual(['flight', 'hotel', 'hotel']);

    const flights = await admin.get('/api/admin/bookings?type=flight').expect(200);
    expect(flights.body.data).toHaveLength(1);
    expect(flights.body.data[0]).toMatchObject({ reference: 'FLY1', totalMinor: 25000 });

    const confirmed = await admin.get('/api/admin/bookings?status=confirmed').expect(200);
    expect(confirmed.body.data).toHaveLength(1);
    expect(confirmed.body.data[0].status).toBe('confirmed');
  });

  it('ACC-17 filters by travel date, not the creation date', async () => {
    const { userId, flightId, hotelId } = await seedBookings();

    // Departing inside the window but created outside it: proves the filter moved.
    await harness.connection
      .collection('flight_bookings')
      .insertOne(flightRow(userId, flightId, 'FLY-IN', '2026-06-15T08:00:00.000Z', '2025-01-01T00:00:00.000Z'));
    // Created inside the window but departing outside it.
    await harness.connection
      .collection('flight_bookings')
      .insertOne(flightRow(userId, flightId, 'FLY-OUT', '2026-07-15T08:00:00.000Z', '2026-06-15T00:00:00.000Z'));
    // Stay overlapping the window, created outside it.
    await harness.connection
      .collection('hotel_bookings')
      .insertOne(hotelRow(userId, hotelId, 'HTL-IN', '2026-06-10', '2026-06-12', '2025-01-01T00:00:00.000Z'));
    // Created inside the window, stay not overlapping it.
    await harness.connection
      .collection('hotel_bookings')
      .insertOne(hotelRow(userId, hotelId, 'HTL-OUT', '2026-07-10', '2026-07-12', '2026-06-15T00:00:00.000Z'));

    const range = 'from=2026-06-01&to=2026-06-30';

    const all = await admin.get(`/api/admin/bookings?${range}`).expect(200);
    expect(all.body.meta.total).toBe(2);
    expect(refs(all.body.data).sort()).toEqual(['FLY-IN', 'HTL-IN']);

    const flights = await admin.get(`/api/admin/bookings?type=flight&${range}`).expect(200);
    expect(refs(flights.body.data)).toEqual(['FLY-IN']);

    const hotels = await admin.get(`/api/admin/bookings?type=hotel&${range}`).expect(200);
    expect(refs(hotels.body.data)).toEqual(['HTL-IN']);
  });

  it('ACC-17 treats the travel-date window as inclusive calendar days', async () => {
    const { userId, flightId, hotelId } = await seedBookings();

    await harness.connection
      .collection('flight_bookings')
      .insertOne(flightRow(userId, flightId, 'FLY-FROM', '2026-06-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z'));
    await harness.connection
      .collection('flight_bookings')
      .insertOne(flightRow(userId, flightId, 'FLY-TO', '2026-06-30T23:59:59.000Z', '2025-01-01T00:00:00.000Z'));
    await harness.connection
      .collection('flight_bookings')
      .insertOne(flightRow(userId, flightId, 'FLY-BEFORE', '2026-05-31T23:59:59.999Z', '2025-01-01T00:00:00.000Z'));
    await harness.connection
      .collection('flight_bookings')
      .insertOne(flightRow(userId, flightId, 'FLY-AFTER', '2026-07-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z'));

    // checkIn == to is inside; checkOut == from is inside.
    await harness.connection
      .collection('hotel_bookings')
      .insertOne(hotelRow(userId, hotelId, 'HTL-CHECKIN-TO', '2026-06-30', '2026-07-02', '2025-01-01T00:00:00.000Z'));
    await harness.connection
      .collection('hotel_bookings')
      .insertOne(hotelRow(userId, hotelId, 'HTL-CHECKOUT-FROM', '2026-05-29', '2026-06-01', '2025-01-01T00:00:00.000Z'));
    await harness.connection
      .collection('hotel_bookings')
      .insertOne(hotelRow(userId, hotelId, 'HTL-BEFORE', '2026-05-01', '2026-05-31', '2025-01-01T00:00:00.000Z'));
    await harness.connection
      .collection('hotel_bookings')
      .insertOne(hotelRow(userId, hotelId, 'HTL-AFTER', '2026-07-01', '2026-07-03', '2025-01-01T00:00:00.000Z'));

    const res = await admin.get('/api/admin/bookings?from=2026-06-01&to=2026-06-30').expect(200);
    expect(refs(res.body.data).sort()).toEqual([
      'FLY-FROM',
      'FLY-TO',
      'HTL-CHECKIN-TO',
      'HTL-CHECKOUT-FROM',
    ]);
  });

  it('BON-01 groups bookings and revenue per provider over a period', async () => {
    const res = await admin.get('/api/admin/analytics').expect(200);
    expect(res.body.totals).toMatchObject({
      bookings: 2,
      flightBookings: 1,
      hotelBookings: 1,
      revenueMinor: 65000,
    });
    expect(res.body.providers).toHaveLength(2);
    expect(res.body.providers.find((p: { providerType: string }) => p.providerType === 'hotel')).toMatchObject({
      bookings: 1,
      revenueMinor: 40000,
    });

    const future = await admin.get('/api/admin/analytics?from=2099-01-01T00:00:00.000Z').expect(200);
    expect(future.body.totals.bookings).toBe(0);
  });
});
