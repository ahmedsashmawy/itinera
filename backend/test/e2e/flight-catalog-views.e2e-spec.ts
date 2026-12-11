import { Types } from 'mongoose';
import { Agent, Harness, createAdmin, createHarness, newAgent, registerUser, resetDatabase } from './harness';
import {
  addCabin,
  createFlight,
  insertBooking,
  seedAirports,
  seedReadyModerator,
} from './flight-fixtures';

/**
 * FLT-05, FLT-06 and FLT-29: editing a Scheduled flight, cancelling it with
 * refunds and released holds, the moderator booking view and the CSV export.
 * Booking rows are inserted raw because P4's writer is not merged; the service
 * still reads and flips them through its ports.
 */
describe('Flight edit, cancellation and moderator views (FLT-05, FLT-06, FLT-29)', () => {
  let harness: Harness;
  let moderator: Agent;
  let airlineId: string;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    await seedAirports(harness);
    const admin = await createAdmin(harness);
    airlineId = (await admin.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS' }).expect(201)).body.id;
    moderator = await seedReadyModerator(harness, airlineId);
  });

  it('FLT-05: only the owning moderator edits a flight', async () => {
    const flight = await createFlight(moderator);

    const admin = await createAdmin(harness, 'other-admin@travel.local');
    const otherAirline = await admin
      .post('/api/airlines')
      .send({ name: 'Other Air', code: 'OA' })
      .expect(201);
    const intruder = await seedReadyModerator(harness, otherAirline.body.id);

    const forbidden = await intruder
      .patch(`/api/flights/${flight.id}`)
      .send({ flightNumber: 'OA1' })
      .expect(403);
    expect(forbidden.body.error).toBe('FORBIDDEN');
  });

  it('FLT-05: a time change notifies Confirmed passengers', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id);
    const passenger = await registerUser(harness);
    await insertBooking(harness, { flightId: flight.id, cabinId: cabin.id, userId: passenger.id });

    const updated = await moderator
      .patch(`/api/flights/${flight.id}`)
      .send({ departureLocal: '2027-12-01T11:00', arrivalLocal: '2027-12-01T15:00' })
      .expect(200);
    expect(updated.body.departureUtc).toBe('2027-12-01T09:00:00.000Z');
    expect(updated.body.arrivalUtc).toBe('2027-12-01T20:00:00.000Z');
    expect(updated.body.durationMin).toBe(660);

    const notices = await harness.connection
      .collection('notifications')
      .find({ userId: new Types.ObjectId(passenger.id), type: 'schedule_changed' })
      .toArray();
    expect(notices).toHaveLength(1);
    expect(notices[0].payload).toMatchObject({
      bookingType: 'flight',
      bookingId: expect.any(String),
      // GEN-06: the departure airport's wall clock with its offset, the same instant.
      effectiveDate: '2027-12-01T11:00:00+02:00',
    });
    expect(new Date(notices[0].payload.effectiveDate as string).toISOString()).toBe(
      '2027-12-01T09:00:00.000Z',
    );
  });

  it('FLT-05: airports are editable until a booking exists, frozen after', async () => {
    const flight = await createFlight(moderator);

    const moved = await moderator
      .patch(`/api/flights/${flight.id}`)
      .send({ departureAirportId: 'LHR', arrivalAirportId: 'CAI' })
      .expect(200);
    expect(moved.body).toMatchObject({ departureAirportId: 'LHR', arrivalAirportId: 'CAI' });

    const cabin = await addCabin(moderator, flight.id);
    await insertBooking(harness, { flightId: flight.id, cabinId: cabin.id });

    const frozen = await moderator
      .patch(`/api/flights/${flight.id}`)
      .send({ arrivalAirportId: 'JFK' })
      .expect(400);
    expect(frozen.body.error).toBe('VALIDATION_FAILED');
    expect(frozen.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'airports' })]),
    );

    // A price change never touches the airports or existing bookings.
    const cabinId = cabin.id;
    const priced = await moderator
      .patch(`/api/flights/${flight.id}/cabins/${cabinId}`)
      .send({ priceMinor: 500_000 })
      .expect(200);
    expect(priced.body.cabins[0].priceMinor).toBe(500_000);
  });

  it('FLT-06: confirm=false previews affected bookings and changes nothing', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id);

    await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      reference: 'TRVCONF',
      totalMinor: 450_000,
    });
    await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      reference: 'TRVHOLD',
      status: 'pending_payment',
      held: true,
      totalMinor: 450_000,
      heldSeats: [
        { flightId: new Types.ObjectId(flight.id), cabinId: new Types.ObjectId(cabin.id), count: 2 },
      ],
    });

    const preview = await moderator
      .post(`/api/flights/${flight.id}/cancel`)
      .send({ confirm: false })
      .expect(200);
    expect(preview.body).toMatchObject({
      confirm: false,
      confirmedCount: 1,
      holdCount: 1,
      totalRefundMinor: 450_000,
    });
    expect(preview.body.affected).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reference: 'TRVCONF', action: 'cancel_and_refund', refundMinor: 450_000 }),
        expect.objectContaining({ reference: 'TRVHOLD', action: 'release_hold', refundMinor: 0 }),
      ]),
    );

    const detail = await newAgent(harness).get(`/api/flights/${flight.id}`).expect(200);
    expect(detail.body.status).toBe('scheduled');
  });

  it('FLT-06: confirm=true cancels, refunds 100%, releases holds and notifies', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const passenger = await registerUser(harness);

    const confirmedId = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: passenger.id,
      reference: 'TRVCONF',
      totalMinor: 450_000,
    });
    const holdId = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: passenger.id,
      reference: 'TRVHOLD',
      status: 'pending_payment',
      held: true,
      totalMinor: 450_000,
      heldSeats: [
        { flightId: new Types.ObjectId(flight.id), cabinId: new Types.ObjectId(cabin.id), count: 2 },
      ],
    });
    await harness.connection.collection('flights').updateOne(
      { _id: new Types.ObjectId(flight.id) },
      { $set: { 'cabins.0.available': 8, 'cabins.0.held': 2 } },
    );

    const result = await moderator
      .post(`/api/flights/${flight.id}/cancel`)
      .send({ confirm: true })
      .expect(200);
    expect(result.body).toMatchObject({ status: 'cancelled', cancelledCount: 1, releasedHolds: 1 });
    expect(result.body.refunds).toEqual([
      expect.objectContaining({
        bookingId: confirmedId,
        id: expect.any(String),
        stripeRefundId: expect.any(String),
      }),
    ]);

    const detail = await newAgent(harness).get(`/api/flights/${flight.id}`).expect(200);
    expect(detail.body.status).toBe('cancelled');
    expect(detail.body.cabins[0]).toMatchObject({ available: 10, held: 0 });

    const bookings = await harness.connection
      .collection('flight_bookings')
      .find({ _id: { $in: [new Types.ObjectId(confirmedId), new Types.ObjectId(holdId)] } })
      .toArray();
    expect(bookings.find((row) => String(row._id) === confirmedId)).toMatchObject({ status: 'cancelled' });
    expect(bookings.find((row) => String(row._id) === holdId)).toMatchObject({ status: 'expired' });

    const refunds = await harness.connection.collection('refunds').find({}).toArray();
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({ amountMinor: 450_000, currency: 'USD', bookingType: 'flight' });

    const types = (
      await harness.connection
        .collection('notifications')
        .find({ userId: new Types.ObjectId(passenger.id) })
        .toArray()
    ).map((row) => row.type);
    expect(types).toEqual(expect.arrayContaining(['booking_cancelled', 'refund_issued']));
  });

  it('FLT-06: a Departed or already Cancelled flight cannot be cancelled again', async () => {
    const flight = await createFlight(moderator);
    await harness.connection
      .collection('flights')
      .updateOne({ _id: new Types.ObjectId(flight.id) }, { $set: { status: 'departed' } });

    const refused = await moderator
      .post(`/api/flights/${flight.id}/cancel`)
      .send({ confirm: true })
      .expect(409);
    expect(refused.body.error).toBe('FLIGHT_NOT_BOOKABLE');

    // The edit path applies the same Scheduled-only rule (FLT-05 + FLT-30).
    const edit = await moderator
      .patch(`/api/flights/${flight.id}`)
      .send({ flightNumber: 'MS999' })
      .expect(409);
    expect(edit.body.error).toBe('FLIGHT_NOT_BOOKABLE');
  });

  it('FLT-29: the booking view lists Confirmed/Cancelled and derives seatsRemaining', async () => {
    const flight = await createFlight(moderator);
    const economy = await addCabin(moderator, flight.id, { capacity: 12 });
    const business = await addCabin(moderator, flight.id, {
      cabinClass: 'business',
      capacity: 5,
      priceMinor: 900_000,
    });

    await insertBooking(harness, {
      flightId: flight.id,
      cabinId: economy.id,
      passengers: [
        { name: 'Amira Hassan', seatNo: '1A' },
        { name: 'Omar Hassan', seatNo: '1B' },
      ],
    });
    await insertBooking(harness, { flightId: flight.id, cabinId: economy.id, status: 'cancelled' });
    await insertBooking(harness, { flightId: flight.id, cabinId: business.id, status: 'pending_payment', held: true });
    await harness.connection.collection('flights').updateOne(
      { _id: new Types.ObjectId(flight.id) },
      { $set: { 'cabins.0.available': 9, 'cabins.0.held': 2 } },
    );

    const view = await moderator.get(`/api/flights/${flight.id}/bookings`).expect(200);
    expect(view.body.data).toHaveLength(2);
    expect(view.body.data.map((row: { status: string }) => row.status).sort()).toEqual([
      'cancelled',
      'confirmed',
    ]);
    expect(
      view.body.data.find((row: { status: string }) => row.status === 'confirmed'),
    ).toMatchObject({
      cabinClass: 'economy',
      passengers: [
        { name: 'Amira Hassan', seatNo: '1A' },
        { name: 'Omar Hassan', seatNo: '1B' },
      ],
      seats: ['1A', '1B'],
    });
    expect(view.body.meta).toMatchObject({ page: 1, limit: 10, total: 2 });
    expect(view.body.meta.seatsRemaining).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ cabinId: economy.id, capacity: 12, available: 9, held: 2, booked: 1 }),
        expect.objectContaining({ cabinId: business.id, capacity: 5, booked: 0 }),
      ]),
    );
  });

  it('FLT-29: the passenger export is CSV bytes with a disposition, not JSON', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id);
    await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      reference: 'TRVCSV',
      passengers: [{ name: 'Amira "A" Hassan', seatNo: '1A' }],
    });

    const response = await moderator.get(`/api/flights/${flight.id}/passengers/export`).expect(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toContain('flight-MS801-passengers.csv');
    expect(response.text.startsWith('reference,name,cabin,seat,status')).toBe(true);
    expect(response.text).toContain('"TRVCSV","Amira ""A"" Hassan","economy","1A","confirmed"');
    expect(() => JSON.parse(response.text)).toThrow();
  });

  it('rejects a capacity below seats booked or held (CAPACITY_BELOW_BOOKED)', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 10 });
    await harness.connection.collection('flights').updateOne(
      { _id: new Types.ObjectId(flight.id) },
      { $set: { 'cabins.0.available': 3, 'cabins.0.held': 2 } },
    );

    const refused = await moderator
      .patch(`/api/flights/${flight.id}/cabins/${cabin.id}`)
      .send({ capacity: 5 })
      .expect(409);
    expect(refused.body.error).toBe('CAPACITY_BELOW_BOOKED');

    const accepted = await moderator
      .patch(`/api/flights/${flight.id}/cabins/${cabin.id}`)
      .send({ capacity: 12 })
      .expect(200);
    expect(accepted.body.cabins[0]).toMatchObject({ capacity: 12, available: 5, held: 2 });
  });
});
