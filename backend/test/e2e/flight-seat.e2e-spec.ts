import { Types } from 'mongoose';
import { Agent, Harness, createAdmin, createHarness, newAgent, registerUser, resetDatabase } from './harness';
import { addCabin, createFlight, insertBooking, seedAirports, seedReadyModerator } from './flight-fixtures';

/** FLT-28 (bonus): the generated map, then assignment ownership, duplicates and bounds. */
describe('Seat selection (bonus FLT-28)', () => {
  let harness: Harness;
  let moderator: Agent;
  let admin: Agent;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    await seedAirports(harness);
    admin = await createAdmin(harness);
    const airlineId = (await admin.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS' }).expect(201)).body.id;
    moderator = await seedReadyModerator(harness, airlineId);
  });

  it('marks an assigned seat and keeps the booking passenger in sync', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const passenger = await registerUser(harness);
    const bookingId = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: passenger.id,
    });

    const map = await newAgent(harness).get(`/api/flights/${flight.id}/seats`).expect(200);
    expect(map.body.cabins[0]).toMatchObject({ cabinId: cabin.id, cabinClass: 'economy', capacity: 12 });
    expect(map.body.cabins[0].seats).toHaveLength(12);
    expect(map.body.cabins[0].seats[0]).toEqual({ seatNo: '1A', assigned: false });
    expect(map.body.cabins[0].seats[10]).toEqual({ seatNo: '2A', assigned: false });

    const assigned = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1a' })
      .expect(200);
    expect(assigned.body.passengers[0]).toMatchObject({ name: 'Amira Hassan', seatNo: '1A' });

    const after = await newAgent(harness).get(`/api/flights/${flight.id}/seats`).expect(200);
    expect(after.body.cabins[0].seats[0]).toEqual({ seatNo: '1A', assigned: true });

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: Types.ObjectId.createFromHexString(bookingId) });
    expect(stored?.passengers?.[0]?.seatNo).toBe('1A');
    expect(await harness.connection.collection('seats').countDocuments({})).toBe(1);
  });

  it('rejects a second passenger on the same seat with DUPLICATE', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const first = await registerUser(harness);
    const second = await registerUser(harness);
    const firstBooking = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: first.id,
    });
    const secondBooking = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: second.id,
    });

    await first.agent
      .patch(`/api/flight-bookings/${firstBooking}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(200);

    const duplicate = await second.agent
      .patch(`/api/flight-bookings/${secondBooking}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(409);
    expect(duplicate.body.error).toBe('DUPLICATE');
  });

  it('keeps the old seat when the requested one is already taken', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const owner = await registerUser(harness);
    const rival = await registerUser(harness);
    const ownerBooking = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: owner.id,
    });
    const rivalBooking = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: rival.id,
    });

    await owner.agent
      .patch(`/api/flight-bookings/${ownerBooking}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(200);
    await rival.agent
      .patch(`/api/flight-bookings/${rivalBooking}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '2A' })
      .expect(200);

    // The failed switch must not clear the seat the passenger already holds.
    const refused = await owner.agent
      .patch(`/api/flight-bookings/${ownerBooking}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '2A' })
      .expect(409);
    expect(refused.body.error).toBe('DUPLICATE');

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: Types.ObjectId.createFromHexString(ownerBooking) });
    expect(stored?.passengers?.[0]?.seatNo).toBe('1A');

    const map = await newAgent(harness).get(`/api/flights/${flight.id}/seats`).expect(200);
    expect(map.body.cabins[0].seats[0]).toEqual({ seatNo: '1A', assigned: true });
    expect(map.body.cabins[0].seats[10]).toEqual({ seatNo: '2A', assigned: true });
  });

  it('refuses a seat for an infant passenger', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const owner = await registerUser(harness);
    const bookingId = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: owner.id,
      passengers: [
        { name: 'Amira Hassan', passengerType: 'adult' },
        { name: 'Baby Hassan', passengerType: 'infant' },
      ],
    });

    const refused = await owner.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 1, cabinId: cabin.id, seatNo: '1A' })
      .expect(400);
    expect(refused.body.error).toBe('VALIDATION_FAILED');
    expect(refused.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'passengerIndex' })]),
    );

    // The adult on the same booking is still allowed a seat.
    await owner.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(200);
  });

  it('assigns on the second segment of a round trip', async () => {
    const outbound = await createFlight(moderator);
    const inbound = await createFlight(moderator, {
      flightNumber: 'MS802',
      departureLocal: '2027-12-05T10:00',
      arrivalLocal: '2027-12-05T14:00',
    });
    const outboundCabin = await addCabin(moderator, outbound.id, { capacity: 12 });
    const inboundCabin = await addCabin(moderator, inbound.id, { capacity: 12 });
    const passenger = await registerUser(harness);
    const bookingId = await insertBooking(harness, {
      flightId: outbound.id,
      cabinId: outboundCabin.id,
      userId: passenger.id,
      segments: [
        { flightId: outbound.id, cabinId: outboundCabin.id },
        { flightId: inbound.id, cabinId: inboundCabin.id },
      ],
    });

    const assigned = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: inboundCabin.id, seatNo: '2B' })
      .expect(200);
    expect(assigned.body.passengers[0].seatNo).toBe('2B');

    const inboundMap = await newAgent(harness).get(`/api/flights/${inbound.id}/seats`).expect(200);
    expect(inboundMap.body.cabins[0].seats[11]).toEqual({ seatNo: '2B', assigned: true });
    const outboundMap = await newAgent(harness).get(`/api/flights/${outbound.id}/seats`).expect(200);
    expect(outboundMap.body.cabins[0].seats[11]).toEqual({ seatNo: '2B', assigned: false });
  });

  it('refuses a seat outside the capacity, an unknown cabin and a bad passenger index', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const passenger = await registerUser(harness);
    const bookingId = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: passenger.id,
    });

    const outside = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '3A' })
      .expect(400);
    expect(outside.body.error).toBe('VALIDATION_FAILED');

    const noSeatI = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1I' })
      .expect(400);
    expect(noSeatI.body.error).toBe('VALIDATION_FAILED');

    const unknownCabin = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: '64b7f0a3a2b1c4d5e6f70009', seatNo: '1A' })
      .expect(404);
    expect(unknownCabin.body.error).toBe('NOT_FOUND');

    const badIndex = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 4, cabinId: cabin.id, seatNo: '1A' })
      .expect(400);
    expect(badIndex.body.error).toBe('VALIDATION_FAILED');
  });

  it('allows only the owner or an admin to choose a seat', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const owner = await registerUser(harness);
    const stranger = await registerUser(harness);
    const bookingId = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: owner.id,
    });

    const forbidden = await stranger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(403);
    expect(forbidden.body.error).toBe('FORBIDDEN');

    await newAgent(harness)
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(401);

    // An admin may re-seat someone else's passenger; the old seat is freed.
    await admin
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(200);
    const reSeated = await admin
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '2A' })
      .expect(200);
    expect(reSeated.body.passengers[0].seatNo).toBe('2A');

    const map = await newAgent(harness).get(`/api/flights/${flight.id}/seats`).expect(200);
    expect(map.body.cabins[0].seats[0].assigned).toBe(false);
    expect(map.body.cabins[0].seats[10].assigned).toBe(true);
  });

  it('refuses seat selection on a booking that is not Confirmed', async () => {
    const flight = await createFlight(moderator);
    const cabin = await addCabin(moderator, flight.id, { capacity: 12 });
    const passenger = await registerUser(harness);
    const bookingId = await insertBooking(harness, {
      flightId: flight.id,
      cabinId: cabin.id,
      userId: passenger.id,
      status: 'pending_payment',
      held: true,
    });

    const refused = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: cabin.id, seatNo: '1A' })
      .expect(400);
    expect(refused.body.error).toBe('VALIDATION_FAILED');
  });

  it('stores independent per-cabin seat assignments on round-trip segments', async () => {
    const outbound = await createFlight(moderator, { flightNumber: 'MS810' });
    const outCabin = await addCabin(moderator, outbound.id, { capacity: 12 });
    const returning = await createFlight(moderator, {
      flightNumber: 'MS811',
      departureAirportId: 'JFK',
      arrivalAirportId: 'CAI',
      departureLocal: '2027-12-08T08:00',
      arrivalLocal: '2027-12-08T22:00',
    });
    const retCabin = await addCabin(moderator, returning.id, { capacity: 12 });
    const passenger = await registerUser(harness);
    const bookingId = await insertBooking(harness, {
      flightId: outbound.id,
      cabinId: outCabin.id,
      userId: passenger.id,
      segments: [
        { flightId: outbound.id, cabinId: outCabin.id, cabinClass: 'economy' },
        { flightId: returning.id, cabinId: retCabin.id, cabinClass: 'economy' },
      ],
    });

    await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: outCabin.id, seatNo: '1A' })
      .expect(200);
    const afterReturn = await passenger.agent
      .patch(`/api/flight-bookings/${bookingId}/seat`)
      .send({ passengerIndex: 0, cabinId: retCabin.id, seatNo: '2B' })
      .expect(200);

    expect(afterReturn.body.passengers[0].seatNo).toBe('1A');
    expect(afterReturn.body.passengers[0].seatAssignments).toEqual({
      [outCabin.id]: '1A',
      [retCabin.id]: '2B',
    });

    const outSeats = await newAgent(harness).get(`/api/flights/${outbound.id}/seats`).expect(200);
    const retSeats = await newAgent(harness).get(`/api/flights/${returning.id}/seats`).expect(200);
    expect(outSeats.body.cabins[0].seats[0]).toEqual({ seatNo: '1A', assigned: true });
    expect(retSeats.body.cabins[0].seats.find((s: { seatNo: string }) => s.seatNo === '2B')?.assigned).toBe(true);
  });
});
