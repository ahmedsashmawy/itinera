import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Flight } from '../../src/database/schemas/flight-catalog.schema';
import { FlightStatusScheduler } from '../../src/modules/flights/flights.scheduler';
import { Agent, Harness, createAdmin, createHarness, newAgent, resetDatabase } from './harness';
import {
  addCabin,
  createFlight,
  createModerator,
  flightBody,
  seedAirports,
  seedReadyModerator,
} from './flight-fixtures';

/**
 * FLT-03, FLT-04, FLT-17, FLT-30 and GEN-06: creating a flight from airport
 * local times, defining cabins, the public detail page and the Departed sweep.
 */
describe('Flight creation, cabins and detail (FLT-03, FLT-04, FLT-17, FLT-30, GEN-06)', () => {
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

  it('FLT-02, GEN-06: airports are public, paged and carry the CSV IANA zone', async () => {
    const response = await newAgent(harness).get('/api/airports').expect(200);
    expect(response.body.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ _id: 'CAI', timeZone: 'Africa/Cairo' }),
        expect.objectContaining({ _id: 'JFK', timeZone: 'America/New_York' }),
        expect.objectContaining({ _id: 'LHR', timeZone: 'Europe/London' }),
      ]),
    );

    const past = await newAgent(harness).get('/api/airports?page=4').expect(200);
    expect(past.body.data).toEqual([]);
    expect(past.body.meta.page).toBe(4);
  });

  it('FLT-03: stores UTC and duration from each airport local time', async () => {
    const created = await createFlight(moderator);

    expect(created).toMatchObject({
      flightNumber: 'MS801',
      departureAirportId: 'CAI',
      arrivalAirportId: 'JFK',
      departureUtc: '2027-12-01T08:00:00.000Z',
      arrivalUtc: '2027-12-01T19:00:00.000Z',
      durationMin: 660,
      status: 'scheduled',
      cabins: [],
    });
  });

  it('FLT-03: two simultaneous creates of one flight number and date leave one flight', async () => {
    const responses = await Promise.all([
      moderator.post('/api/flights').send(flightBody()),
      moderator.post('/api/flights').send(flightBody()),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(responses.find((response) => response.status === 409)?.body.error).toBe('DUPLICATE');

    const rows = await harness.connection.collection('flights').find({ flightNumber: 'MS801' }).toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0].departureLocalDate).toBe('2027-12-01');
  });

  it('FLT-03: the database itself refuses a second flight number on one departure date', async () => {
    const flights = harness.app.get<Model<Flight>>(getModelToken(Flight.name));
    await flights.init();
    const row = {
      airlineId: new Types.ObjectId(airlineId),
      flightNumber: 'MS900',
      departureAirportId: 'CAI',
      arrivalAirportId: 'JFK',
      departureUtc: new Date('2027-12-02T08:00:00.000Z'),
      departureLocalDate: '2027-12-02',
      arrivalUtc: new Date('2027-12-02T19:00:00.000Z'),
      durationMin: 660,
      status: 'scheduled',
      cabins: [],
    };
    await flights.create(row);
    await expect(
      flights.create({ ...row, departureUtc: new Date('2027-12-02T20:00:00.000Z') }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('FLT-03: refuses the same airport, an unknown airport and a past departure', async () => {
    const same = await moderator
      .post('/api/flights')
      .send(flightBody({ arrivalAirportId: 'CAI' }))
      .expect(400);
    expect(same.body.error).toBe('VALIDATION_FAILED');

    const unknown = await moderator
      .post('/api/flights')
      .send(flightBody({ arrivalAirportId: 'XXX' }))
      .expect(400);
    expect(unknown.body.error).toBe('VALIDATION_FAILED');

    const past = await moderator
      .post('/api/flights')
      .send(flightBody({ departureLocal: '2026-11-17T10:00', arrivalLocal: '2026-11-17T14:00' }))
      .expect(400);
    expect(past.body.error).toBe('VALIDATION_FAILED');
  });

  it('FLT-03: a departure inside the cron guard minute is refused', async () => {
    // Build a wall clock a few seconds from now, expressed in Cairo time.
    const soon = new Date(Date.now() + 20_000);
    const cairoWallClock = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .format(soon)
      .replace(',', '')
      .replace(' ', 'T');

    const response = await moderator
      .post('/api/flights')
      .send(flightBody({ departureLocal: cairoWallClock, arrivalLocal: '2027-12-01T14:00' }))
      .expect(400);
    expect(response.body.error).toBe('VALIDATION_FAILED');
  });

  it('FLT-03: compares arrival with departure in UTC, not on the wall clock', async () => {
    // 10:00 New York is 15:00Z and 16:00 Cairo is 14:00Z: the arrival is earlier.
    const response = await moderator
      .post('/api/flights')
      .send(
        flightBody({
          departureAirportId: 'JFK',
          arrivalAirportId: 'CAI',
          departureLocal: '2027-12-01T10:00',
          arrivalLocal: '2027-12-01T16:00',
        }),
      )
      .expect(400);
    expect(response.body.error).toBe('VALIDATION_FAILED');
  });

  it('FLT-03: a number is unique per airline per departure date', async () => {
    await createFlight(moderator);

    const duplicate = await moderator.post('/api/flights').send(flightBody()).expect(409);
    expect(duplicate.body.error).toBe('DUPLICATE');

    // Another local date on the same route is a different flight.
    await createFlight(moderator, {
      departureLocal: '2027-12-02T10:00',
      arrivalLocal: '2027-12-02T14:00',
    });
  });

  it('FLT-03: a flight needs the airline baggage policy first', async () => {
    const admin = await createAdmin(harness, 'second-admin@travel.local');
    const otherAirline = await admin
      .post('/api/airlines')
      .send({ name: 'No Policy Air', code: 'NP' })
      .expect(201);
    const policyLess = await createModerator(harness, otherAirline.body.id);

    const response = await policyLess.post('/api/flights').send(flightBody()).expect(400);
    expect(response.body.error).toBe('VALIDATION_FAILED');
    expect(response.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'baggagePolicy' })]),
    );
  });

  it('FLT-04: one cabin per class, copied allowance, editable price and capacity', async () => {
    const flight = await createFlight(moderator);

    const cabin = await moderator
      .post(`/api/flights/${flight.id}/cabins`)
      .send({ cabinClass: 'economy', capacity: 180, priceMinor: 450_000 })
      .expect(201);
    expect(cabin.body.cabins[0]).toMatchObject({
      cabinClass: 'economy',
      capacity: 180,
      available: 180,
      held: 0,
      freeBags: 1,
      maxBagKg: 23,
    });

    const duplicate = await moderator
      .post(`/api/flights/${flight.id}/cabins`)
      .send({ cabinClass: 'economy', capacity: 20, priceMinor: 100 })
      .expect(409);
    expect(duplicate.body.error).toBe('DUPLICATE');

    const unknownClass = await moderator
      .post(`/api/flights/${flight.id}/cabins`)
      .send({ cabinClass: 'luxury', capacity: 8, priceMinor: 100 })
      .expect(400);
    expect(unknownClass.body.error).toBe('VALIDATION_FAILED');

    const cabinId = cabin.body.cabins[0].id;
    const updated = await moderator
      .patch(`/api/flights/${flight.id}/cabins/${cabinId}`)
      .send({ priceMinor: 475_000, capacity: 200 })
      .expect(200);
    expect(updated.body.cabins[0]).toMatchObject({
      priceMinor: 475_000,
      capacity: 200,
      available: 200,
      held: 0,
    });
  });

  it('FLT-17, GEN-06: public detail shows local times, zones, cabins and tiers', async () => {
    const flight = await createFlight(moderator);
    await addCabin(moderator, flight.id, { cabinClass: 'business', capacity: 20, priceMinor: 900_000 });
    await moderator
      .put(`/api/airlines/${airlineId}/cancellation-policy`)
      .send({ cancellationTiers: [{ daysBefore: 7, refundPercent: 75 }] })
      .expect(200);

    const detail = await newAgent(harness).get(`/api/flights/${flight.id}`).expect(200);
    expect(detail.body.departure).toEqual({ local: '2027-12-01T10:00', timeZone: 'Africa/Cairo' });
    expect(detail.body.arrival).toEqual({ local: '2027-12-01T14:00', timeZone: 'America/New_York' });
    expect(detail.body.airline).toMatchObject({ code: 'MS', name: 'EgyptAir' });
    expect(detail.body.cancellationTiers).toEqual([{ daysBefore: 7, refundPercent: 75 }]);
    expect(detail.body.baggagePolicy).toMatchObject({ extraBagPriceMinor: 2500 });
    expect(detail.body.cabins[0]).toMatchObject({
      cabinClass: 'business',
      priceMinor: 900_000,
      available: 20,
      freeBags: 1,
      maxBagKg: 23,
    });
  });

  it('FLT-30: the sweep marks elapsed flights Departed and freezes edits', async () => {
    const flight = await createFlight(moderator);
    const now = Date.now();
    await harness.connection.collection('flights').updateOne(
      { _id: new Types.ObjectId(flight.id) },
      {
        $set: {
          departureUtc: new Date(now - 60_000),
          arrivalUtc: new Date(now + 60_000),
        },
      },
    );

    const swept = await harness.app.get(FlightStatusScheduler).sweep();
    expect(swept).toBe(1);

    const detail = await newAgent(harness).get(`/api/flights/${flight.id}`).expect(200);
    expect(detail.body.status).toBe('departed');

    const frozen = await moderator
      .post(`/api/flights/${flight.id}/cabins`)
      .send({ cabinClass: 'economy', capacity: 10, priceMinor: 100 })
      .expect(409);
    expect(frozen.body.error).toBe('FLIGHT_NOT_BOOKABLE');

    // A second sweep of an already Departed flight changes nothing.
    expect(await harness.app.get(FlightStatusScheduler).sweep()).toBe(0);
  });
});
