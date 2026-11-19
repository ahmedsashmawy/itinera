import { Types } from 'mongoose';

import { createModerator } from '../e2e/flight-fixtures';
import { Harness, createHarness, registerUser, RegisteredUser } from '../e2e/harness';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';

/**
 * FLT-25, FLT-23, FLT-19, FLT-05, FLT-22 — the booking routes that Gate B does
 * not walk: the list and the detail, the e-ticket PDF, the completion guards and
 * the two typed refusals a hold can raise. The suites are hand-owned, so this is
 * P4's spec alongside 02, 03, 04, 05 and 07.
 */
describe('Vertical spec 10 - booking lifecycle guards', () => {
  let harness: Harness;
  let seeds: FlightSeeds;

  beforeAll(async () => {
    harness = await createHarness();
    seeds = await seedFlightWorld(harness.connection);
  });

  afterAll(async () => {
    await harness?.close();
  });

  const outbound = () => ({
    flightId: String(seeds.outboundFlightId),
    cabinId: String(seeds.outboundCabinId),
  });

  async function holdSeats(
    user: RegisteredUser,
    passengerCounts: { adults: number; children: number; infants: number },
    segment = outbound(),
  ): Promise<string> {
    const response = await user.agent
      .post('/api/flight-bookings/hold')
      .send({ segments: [segment], passengerCounts })
      .expect(201);
    return response.body.bookingId as string;
  }

  function cabinCounters(
    flight: unknown,
    cabinId: string,
  ): { capacity: number; available: number; held: number } | undefined {
    const cabins = (flight as { cabins?: Array<Record<string, number>> } | null)?.cabins;
    return cabins?.find((cabin) => String(cabin._id) === cabinId) as
      | { capacity: number; available: number; held: number }
      | undefined;
  }

  it('lists own bookings in the upcoming group, and only for their owner (FLT-25)', async () => {
    const user = await registerUser(harness);
    const bookingId = await holdSeats(user, { adults: 1, children: 0, infants: 0 });

    const response = await user.agent.get('/api/flight-bookings').expect(200);

    expect(response.body.meta).toMatchObject({ page: 1, limit: 10, total: 1 });
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      bookingId,
      type: 'one_way',
      status: 'pending_payment',
      group: 'upcoming',
      flightNumber: 'MS-701',
      cabinClass: 'economy',
      // api-conventions.md 8: the row shows an instant, so it carries its zone.
      timeZone: 'Africa/Cairo',
      passengerCount: 0,
    });

    const emptyGroup = await user.agent
      .get('/api/flight-bookings')
      .query({ group: 'cancelled' })
      .expect(200);
    expect(emptyGroup.body.data).toHaveLength(0);

    const stranger = await registerUser(harness);
    const hidden = await stranger.agent
      .get(`/api/flight-bookings/${bookingId}`)
      .expect(404);
    expect(hidden.body.error).toBe('NOT_FOUND');
  });

  it('returns the detail with both segment zones (FLT-25, api-conventions.md 8)', async () => {
    const user = await registerUser(harness);
    const bookingId = await holdSeats(user, { adults: 1, children: 0, infants: 0 });

    const detail = await user.agent.get(`/api/flight-bookings/${bookingId}`).expect(200);

    expect(detail.body.segments[0]).toMatchObject({
      flightId: String(seeds.outboundFlightId),
      cabinId: String(seeds.outboundCabinId),
      departureTimeZone: 'Africa/Cairo',
      arrivalTimeZone: 'Asia/Dubai',
    });
    expect(detail.body.cancellation).toBeUndefined();
  });

  it('serves the e-ticket PDF only once the booking has a reference (FLT-23)', async () => {
    const user = await registerUser(harness);
    const bookingId = await holdSeats(user, { adults: 1, children: 0, infants: 0 });

    const beforePayment = await user.agent
      .get(`/api/flight-bookings/${bookingId}/e-ticket`)
      .expect(404);
    expect(beforePayment.body.error).toBe('NOT_FOUND');

    // P7's webhook sets status and reference inside its transition; this spec
    // writes the same two fields so the PDF route has a paid booking to read.
    await harness.connection.collection('flight_bookings').updateOne(
      { _id: new Types.ObjectId(bookingId) },
      { $set: { status: 'confirmed', reference: 'TRV-E2ETKT' } },
    );

    const ticket = await user.agent
      .get(`/api/flight-bookings/${bookingId}/e-ticket`)
      .expect(200);
    expect(ticket.headers['content-type']).toContain('application/pdf');
    expect(ticket.headers['content-disposition']).toContain('e-ticket-TRV-E2ETKT.pdf');
    expect(ticket.body.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('rejects an impossible calendar date of birth (FLT-19)', async () => {
    const user = await registerUser(harness);
    const bookingId = await holdSeats(user, { adults: 1, children: 0, infants: 0 });

    const response = await user.agent
      .post('/api/flight-bookings')
      .send({
        bookingId,
        passengers: [
          {
            name: 'Impossible Date',
            dob: '2000-02-31',
            passengerType: 'adult',
            passportNo: 'G6666666',
          },
        ],
      })
      .expect(400);

    expect(response.body.error).toBe('VALIDATION_FAILED');
    expect(response.body.details).toContainEqual(
      expect.objectContaining({ field: 'dob' }),
    );
  });

  it('refuses to change the passengers once a payment intent exists', async () => {
    const user = await registerUser(harness);
    const bookingId = await holdSeats(user, { adults: 1, children: 0, infants: 0 });

    await harness.connection.collection('flight_bookings').updateOne(
      { _id: new Types.ObjectId(bookingId) },
      { $set: { paymentId: new Types.ObjectId() } },
    );

    const response = await user.agent
      .post('/api/flight-bookings')
      .send({
        bookingId,
        passengers: [
          {
            name: 'Too Late',
            dob: '1990-01-01',
            passengerType: 'adult',
            passportNo: 'H7777777',
          },
        ],
      })
      .expect(409);

    expect(response.body.error).toBe('VERSION_CONFLICT');
  });

  it('caps a hold at nine passengers (FLT-22)', async () => {
    const user = await registerUser(harness);

    const response = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [outbound()],
        passengerCounts: { adults: 5, children: 5, infants: 0 },
      })
      .expect(400);

    expect(response.body.error).toBe('VALIDATION_FAILED');
    expect(response.body.details).toContainEqual(
      expect.objectContaining({ field: 'passengerCounts' }),
    );
  });

  it('refuses a hold on a deactivated airline (PROVIDER_DEACTIVATED)', async () => {
    const user = await registerUser(harness);
    const inactive = await harness.connection
      .collection<{ cabins: Array<{ _id: Types.ObjectId }> }>('flights')
      .findOne({ _id: seeds.inactiveFlightId });
    const cabinId = String(inactive?.cabins[0]?._id);

    const response = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [{ flightId: String(seeds.inactiveFlightId), cabinId }],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
      })
      .expect(409);

    expect(response.body.error).toBe('PROVIDER_DEACTIVATED');
  });

  it('refuses a hold inside the one-minute departure lag (FLIGHT_DEPARTING)', async () => {
    const now = Date.now();
    const flightId = new Types.ObjectId();
    const cabinId = new Types.ObjectId();

    await harness.connection.collection('flights').insertOne({
      _id: flightId,
      airlineId: seeds.airlineId,
      flightNumber: 'MS-999',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureUtc: new Date(now + 30_000),
      arrivalUtc: new Date(now + 3 * 60 * 60 * 1000),
      durationMin: 180,
      status: 'scheduled',
      cabins: [
        {
          _id: cabinId,
          cabinClass: 'economy',
          capacity: 5,
          available: 5,
          held: 0,
          priceMinor: 24_500,
          freeBags: 1,
          maxBagKg: 23,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const user = await registerUser(harness);
    const response = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [{ flightId: String(flightId), cabinId: String(cabinId) }],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
      })
      .expect(409);

    expect(response.body.error).toBe('FLIGHT_DEPARTING');

    const flight = await harness.connection
      .collection('flights')
      .findOne({ _id: flightId });
    expect(cabinCounters(flight, String(cabinId))).toMatchObject({
      capacity: 5,
      available: 5,
      held: 0,
    });
  });

  it('edits cabin capacity over HTTP and refuses to cut it below held seats (FLT-05)', async () => {
    const flightId = new Types.ObjectId();
    const cabinId = new Types.ObjectId();
    const departureUtc = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);

    await harness.connection.collection('flights').insertOne({
      _id: flightId,
      airlineId: seeds.airlineId,
      flightNumber: 'MS-998',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureUtc,
      arrivalUtc: new Date(departureUtc.getTime() + 3 * 60 * 60 * 1000),
      durationMin: 180,
      status: 'scheduled',
      cabins: [
        {
          _id: cabinId,
          cabinClass: 'economy',
          capacity: 5,
          available: 5,
          held: 0,
          priceMinor: 24_500,
          freeBags: 1,
          maxBagKg: 23,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const moderator = await createModerator(harness, String(seeds.airlineId));
    const user = await registerUser(harness);
    await holdSeats(
      user,
      { adults: 4, children: 0, infants: 0 },
      { flightId: String(flightId), cabinId: String(cabinId) },
    );

    const refused = await moderator
      .patch(`/api/flights/${flightId}/cabins/${cabinId}`)
      .send({ capacity: 3 })
      .expect(409);
    expect(refused.body.error).toBe('CAPACITY_BELOW_BOOKED');

    await moderator
      .patch(`/api/flights/${flightId}/cabins/${cabinId}`)
      .send({ capacity: 8 })
      .expect(200);

    const flight = await harness.connection
      .collection('flights')
      .findOne({ _id: flightId });
    expect(cabinCounters(flight, String(cabinId))).toMatchObject({
      capacity: 8,
      available: 4,
      held: 4,
    });
  });
});
