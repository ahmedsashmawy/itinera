import { Types } from 'mongoose';

import {
  Agent,
  Harness,
  createHarness,
  newAgent,
  registerUser,
  resetDatabase,
} from './harness';

/**
 * FLT-23 and ITN-28 as calendar downloads: the route returns bytes with an
 * attachment header, the owner (or a public itinerary's reader) gets a valid
 * VCALENDAR, and everything else is 401/403/404 exactly as the e-ticket and
 * the PDF export already answer.
 */

interface SeededBooking {
  bookingId: string;
  reference: string;
}

/** Reads a download as a Buffer instead of letting superagent parse it. */
function download(agent: Agent, url: string) {
  return agent
    .get(url)
    .buffer(true)
    .parse((res, callback) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => callback(null, Buffer.concat(chunks)));
    });
}

function calendarText(response: { body: unknown }): string {
  return (response.body as Buffer).toString('utf8');
}

const DEPARTURE = new Date('2027-12-01T08:30:00.000Z');
const ARRIVAL = new Date('2027-12-01T12:05:00.000Z');

/** `airlines.code` is unique; raw inserts still have to respect it. */
let seededAirlines = 0;

/** A scheduled flight plus one paid booking of it, both written raw. */
async function seedBooking(
  harness: Harness,
  userId: string,
  overrides: { status?: string; reference?: string | null } = {},
): Promise<SeededBooking> {
  const airlineId = new Types.ObjectId();
  const flightId = new Types.ObjectId();
  const cabinId = new Types.ObjectId();

  await harness.connection.collection('airlines').insertOne({
    _id: airlineId,
    name: 'EgyptAir',
    code: `M${seededAirlines++}`,
    isActive: true,
  });
  await harness.connection.collection('flights').insertOne({
    _id: flightId,
    airlineId,
    flightNumber: 'MS-701',
    departureAirportId: 'CAI',
    arrivalAirportId: 'JFK',
    departureUtc: DEPARTURE,
    arrivalUtc: ARRIVAL,
    durationMin: 215,
    status: 'scheduled',
    cabins: [
      {
        _id: cabinId,
        cabinClass: 'economy',
        capacity: 12,
        available: 12,
        held: 0,
        priceMinor: 450_000,
        freeBags: 1,
        maxBagKg: 23,
      },
    ],
  });

  const reference = overrides.reference === null ? undefined : (overrides.reference ?? 'TRV-ICS001');
  const bookingId = new Types.ObjectId();
  await harness.connection.collection('flight_bookings').insertOne({
    _id: bookingId,
    ...(reference ? { reference } : {}),
    userId: new Types.ObjectId(userId),
    type: 'one_way',
    segments: [
      {
        flightId,
        cabinId,
        cabinClass: 'economy',
        departureUtc: DEPARTURE,
        arrivalUtc: ARRIVAL,
        priceMinor: 450_000,
        baggage: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 },
      },
    ],
    passengers: [
      {
        name: 'Amira Hassan',
        dob: '1990-01-01',
        passengerType: 'adult',
        passportNo: 'G1234567',
        extraBags: [],
        feeMinor: 0,
      },
    ],
    passengerCounts: { adults: 1, children: 0, infants: 0 },
    totalMinor: 450_000,
    status: overrides.status ?? 'confirmed',
    holdExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    held: overrides.status === 'pending_payment',
    heldSeats: [],
    changeHistory: [],
    createdAt: new Date(),
  });

  return { bookingId: bookingId.toHexString(), reference: reference ?? '' };
}

describe('calendar exports (FLT-23, ITN-28)', () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });
  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    await harness.connection
      .collection<{ _id: string; name: string; cityId: string; countryCode: string; timeZone: string }>(
        'airports',
      )
      .insertMany([
        { _id: 'CAI', name: 'Cairo International', cityId: 'cairo', countryCode: 'EG', timeZone: 'Africa/Cairo' },
        { _id: 'JFK', name: 'John F. Kennedy', cityId: 'new_york', countryCode: 'US', timeZone: 'America/New_York' },
      ]);
    // P1's FX cache, so the itinerary reads never reach the network.
    await harness.connection.collection('exchange_rates').insertOne({
      date: new Date().toISOString().slice(0, 10),
      base: 'USD',
      rates: { USD: 1, EGP: 48.5 },
      fetchedAt: new Date(),
    });
  });

  describe('GET /api/flight-bookings/:id/ics', () => {
    it('returns a text/calendar attachment for the owner of a paid booking', async () => {
      const user = await registerUser(harness);
      const { bookingId, reference } = await seedBooking(harness, user.id);

      const response = await download(user.agent, `/api/flight-bookings/${bookingId}/ics`).expect(200);

      expect(response.headers['content-type']).toContain('text/calendar');
      expect(response.headers['content-disposition']).toBe(
        `attachment; filename="flight-booking-${reference}.ics"`,
      );
      expect(response.headers['content-length']).toBe(String((response.body as Buffer).length));

      const ics = calendarText(response);
      expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
      expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
      expect(ics).toContain(`UID:flight-${reference}-0@itinera.local`);
      expect(ics).toContain('SUMMARY:MS-701 CAI → JFK');
      expect(ics).toContain('DTSTART:20271201T083000Z');
    });

    it('answers 401 without a session', async () => {
      const user = await registerUser(harness);
      const { bookingId } = await seedBooking(harness, user.id);

      await newAgent(harness).get(`/api/flight-bookings/${bookingId}/ics`).expect(401);
    });

    it('answers 404 for another user and for an unconfirmed hold', async () => {
      const owner = await registerUser(harness);
      const stranger = await registerUser(harness);
      const { bookingId } = await seedBooking(harness, owner.id);

      await stranger.agent.get(`/api/flight-bookings/${bookingId}/ics`).expect(404);

      const hold = await seedBooking(harness, owner.id, {
        status: 'pending_payment',
        reference: null,
        // A hold has no reference; the e-ticket rule is the same for the calendar.
      });
      const holdResponse = await owner.agent
        .get(`/api/flight-bookings/${hold.bookingId}/ics`)
        .expect(404);
      expect(holdResponse.body.error).toBe('NOT_FOUND');
    });
  });

  describe('GET /api/itineraries/:id/ics', () => {
    const createItinerary = (agent: Agent, over: Record<string, unknown> = {}) =>
      agent
        .post('/api/itineraries')
        .send({
          title: 'Cairo and Tokyo',
          countries: ['EG', 'JP'],
          startDate: '2027-12-01',
          ...over,
        })
        .expect(201);

    async function itineraryWithDays(agent: Agent): Promise<string> {
      const created = await createItinerary(agent);
      const id = created.body._id as string;

      const first = await agent
        .post(`/api/itineraries/${id}/days`)
        .send({ cityId: 'cairo', notes: 'Arrive and settle in' })
        .expect(201);
      const dayId = first.body.days[0]._id as string;
      await agent
        .post(`/api/itineraries/${id}/days/${dayId}/activities`)
        .send({ name: 'Pyramids tour', description: 'Giza plateau', time: '09:30', costMinor: 1500, currency: 'USD' })
        .expect(201);

      // A second day with no activities: it must still reach the calendar.
      await agent.post(`/api/itineraries/${id}/days`).send({ cityId: 'cairo' }).expect(201);
      return id;
    }

    it('returns a text/calendar attachment for the owner', async () => {
      const owner = await registerUser(harness);
      const id = await itineraryWithDays(owner.agent);

      const response = await download(owner.agent, `/api/itineraries/${id}/ics`).expect(200);

      expect(response.headers['content-type']).toContain('text/calendar');
      expect(response.headers['content-disposition']).toBe(
        `attachment; filename="itinerary-${id}.ics"`,
      );
      expect(response.headers['content-length']).toBe(String((response.body as Buffer).length));

      const ics = calendarText(response);
      expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
      expect(ics).toContain('X-WR-CALNAME:Cairo and Tokyo');
      expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
      expect(ics).toContain('DTSTART:20271201T093000');
      expect(ics).toContain('DTSTART;VALUE=DATE:20271202');
      expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    });

    it('serves a public itinerary to another reader and refuses a private one', async () => {
      const owner = await registerUser(harness);
      const other = await registerUser(harness);
      const id = await itineraryWithDays(owner.agent);

      const denied = await other.agent.get(`/api/itineraries/${id}/ics`).expect(403);
      expect(denied.body.error).toBe('FORBIDDEN');

      await owner.agent.patch(`/api/itineraries/${id}`).send({ visibility: 'public' }).expect(200);

      const shared = await download(other.agent, `/api/itineraries/${id}/ics`).expect(200);
      expect(shared.headers['content-type']).toContain('text/calendar');
      expect(calendarText(shared)).toContain('BEGIN:VCALENDAR');
    });

    it('answers 401 without a session', async () => {
      const owner = await registerUser(harness);
      const id = await itineraryWithDays(owner.agent);

      await newAgent(harness).get(`/api/itineraries/${id}/ics`).expect(401);
    });
  });
});
