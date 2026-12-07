import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Types } from 'mongoose';

import { seedAirports, seedReadyModerator } from './flight-fixtures';
import {
  Harness,
  createAdmin,
  createHarness,
  newAgent,
  registerUser,
  resetDatabase,
} from './harness';
import { createHotelModerator, day, hotelBody, roomBody } from './hotel-fixtures';

describe('Phase 2A: Cloud readiness, M2 read routes, and remaining bonuses', () => {
  let harness: Harness;
  let savedMailHost: string | undefined;
  const outbox = join(process.cwd(), 'tmp', 'outbox');

  beforeAll(async () => {
    savedMailHost = process.env.MAIL_HOST;
    delete process.env.MAIL_HOST;
    harness = await createHarness();
  });

  afterAll(async () => {
    if (existsSync(outbox)) rmSync(outbox, { recursive: true, force: true });
    if (savedMailHost !== undefined) process.env.MAIL_HOST = savedMailHost;
    await harness?.close();
  });

  beforeEach(async () => {
    if (existsSync(outbox)) rmSync(outbox, { recursive: true, force: true });
    await resetDatabase(harness.connection);
    await seedAirports(harness);
  });

  it('GET /api/health returns 200 ok publicly with connected db state', async () => {
    const res = await newAgent(harness).get('/api/health').expect(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      db: 'connected',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api/admin/providers lists and filters airlines & hotels for admins only', async () => {
    const admin = await createAdmin(harness);
    const traveller = await registerUser(harness);

    await admin.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS' }).expect(201);
    const hotel = await admin
      .post('/api/hotels')
      .send(hotelBody({ name: 'Nile View Hotel' }))
      .expect(201);
    await admin.patch(`/api/admin/providers/hotel/${hotel.body.id}/deactivate`).expect(200);

    await traveller.agent.get('/api/admin/providers').expect(403);

    const all = await admin.get('/api/admin/providers').expect(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.meta).toMatchObject({ page: 1, limit: 10, total: 2 });

    const inactiveHotels = await admin
      .get('/api/admin/providers?type=hotel&isActive=false&q=Nile')
      .expect(200);
    expect(inactiveHotels.body.data).toHaveLength(1);
    expect(inactiveHotels.body.data[0]).toMatchObject({
      id: hotel.body.id,
      type: 'hotel',
      name: 'Nile View Hotel',
      isActive: false,
    });
  });

  it('GET /api/flights returns owning airline moderator fleet and admin filtered list', async () => {
    const admin = await createAdmin(harness);
    const traveller = await registerUser(harness);
    const ms = await admin.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS' }).expect(201);
    const lh = await admin.post('/api/airlines').send({ name: 'Lufthansa', code: 'LH' }).expect(201);

    const modMs = await seedReadyModerator(harness, ms.body.id);
    const modLh = await seedReadyModerator(harness, lh.body.id);

    const f1 = await modMs
      .post('/api/flights')
      .send({
        flightNumber: 'MS801',
        departureAirportId: 'CAI',
        arrivalAirportId: 'JFK',
        departureLocal: '2027-12-01T10:00',
        arrivalLocal: '2027-12-01T14:00',
      })
      .expect(201);
    await modMs.post(`/api/flights/${f1.body.id}/cancel`).send({ confirm: true }).expect(200);
    await modLh
      .post('/api/flights')
      .send({
        flightNumber: 'LH580',
        departureAirportId: 'LHR',
        arrivalAirportId: 'CAI',
        departureLocal: '2027-12-02T10:00',
        arrivalLocal: '2027-12-02T16:00',
      })
      .expect(201);

    await traveller.agent.get('/api/flights').expect(403);
    await modMs.get(`/api/flights?airlineId=${lh.body.id}`).expect(403);

    const modList = await modMs.get('/api/flights').expect(200);
    expect(modList.body.data).toHaveLength(1);
    expect(modList.body.data[0]).toMatchObject({
      flightNumber: 'MS801',
      status: 'cancelled',
      departureTimeZone: 'Africa/Cairo',
      arrivalTimeZone: 'America/New_York',
    });

    const adminFiltered = await admin.get(`/api/flights?airlineId=${lh.body.id}`).expect(200);
    expect(adminFiltered.body.data).toHaveLength(1);
    expect(adminFiltered.body.data[0].flightNumber).toBe('LH580');
  });

  it('GET /api/hotels/:id/availability includes room management metadata', async () => {
    const admin = await createAdmin(harness);
    const hotel = await admin.post('/api/hotels').send(hotelBody()).expect(201);
    const mod = await createHotelModerator(harness, hotel.body.id);

    const room = await mod
      .post(`/api/hotels/${hotel.body.id}/rooms`)
      .send(roomBody({ roomNumber: '305', beds: 2, maxOccupancy: 4, pricePerNightMinor: 85000 }))
      .expect(201);
    await mod
      .post(`/api/hotels/${hotel.body.id}/rooms/${room.body.id}/availability`)
      .send({ from: day(1), to: day(10) })
      .expect(201);

    const res = await mod
      .get(`/api/hotels/${hotel.body.id}/availability?from=${day(2)}&to=${day(4)}`)
      .expect(200);
    expect(res.body.data[0]).toMatchObject({
      roomId: room.body.id,
      roomNumber: '305',
      beds: 2,
      maxOccupancy: 4,
      pricePerNightMinor: 85000,
      everReserved: false,
      availability: [{ from: day(1), to: day(10) }],
      blocked: [],
    });
  });

  it('BLG-13: attaches an own or public itinerary to a post and detaches with null', async () => {
    const author = await registerUser(harness);
    const other = await registerUser(harness);

    const ownItinerary = await author.agent
      .post('/api/itineraries')
      .send({ title: 'Egypt Trip', countries: ['EG'], startDate: '2027-12-01' })
      .expect(201);
    const privateForeign = await other.agent
      .post('/api/itineraries')
      .send({ title: 'Secret Trip', countries: ['EG'], startDate: '2027-12-01' })
      .expect(201);

    const post = await author.agent
      .post('/api/posts')
      .send({ title: 'My Cairo story', body: 'Walking by the Nile at sunrise.', status: 'published' })
      .expect(201);

    await author.agent
      .patch(`/api/posts/${post.body.id}/itinerary`)
      .send({ itineraryId: privateForeign.body._id })
      .expect(404);

    const attached = await author.agent
      .patch(`/api/posts/${post.body.id}/itinerary`)
      .send({ itineraryId: ownItinerary.body._id })
      .expect(200);
    expect(attached.body.itineraryId).toBe(ownItinerary.body._id);

    const detached = await author.agent
      .patch(`/api/posts/${post.body.id}/itinerary`)
      .send({ itineraryId: null })
      .expect(200);
    expect(detached.body.itineraryId).toBeNull();
  });

  it('BON-02: saves, lists, deduplicates and removes hotel and itinerary favourites', async () => {
    const admin = await createAdmin(harness);
    const hotel = await admin.post('/api/hotels').send(hotelBody()).expect(201);
    const user = await registerUser(harness);
    const other = await registerUser(harness);

    const privItin = await other.agent
      .post('/api/itineraries')
      .send({ title: 'Private Trip', countries: ['EG'], startDate: '2027-12-01' })
      .expect(201);
    const pubItin = await other.agent
      .post('/api/itineraries')
      .send({ title: 'Public Trip', countries: ['EG'], startDate: '2027-12-01', visibility: 'public' })
      .expect(201);

    await user.agent
      .post('/api/favourites')
      .send({ targetType: 'itinerary', targetId: privItin.body._id })
      .expect(404);

    const favHotel = await user.agent
      .post('/api/favourites')
      .send({ targetType: 'hotel', targetId: hotel.body.id })
      .expect(201);
    expect(favHotel.body.target).toMatchObject({ name: 'Nile View Hotel', cityId: 'cairo' });

    const dup = await user.agent
      .post('/api/favourites')
      .send({ targetType: 'hotel', targetId: hotel.body.id })
      .expect(409);
    expect(dup.body.error).toBe('DUPLICATE');

    await user.agent
      .post('/api/favourites')
      .send({ targetType: 'itinerary', targetId: pubItin.body._id })
      .expect(201);

    const listAll = await user.agent.get('/api/favourites').expect(200);
    expect(listAll.body.meta.total).toBe(2);

    const listHotels = await user.agent.get('/api/favourites?type=hotel').expect(200);
    expect(listHotels.body.data).toHaveLength(1);
    expect(listHotels.body.data[0].targetType).toBe('hotel');

    await other.agent.delete(`/api/favourites/${favHotel.body.id}`).expect(404);
    await user.agent.delete(`/api/favourites/${favHotel.body.id}`).expect(200);
    const afterDelete = await user.agent.get('/api/favourites').expect(200);
    expect(afterDelete.body.meta.total).toBe(1);
  });

  it('ITN-28: exports a 60-day itinerary as PDF and blocks another user on a private itinerary', async () => {
    const owner = await registerUser(harness);
    const other = await registerUser(harness);

    const created = await owner.agent
      .post('/api/itineraries')
      .send({ title: 'Grand 60-Day Expedition', countries: ['EG'], startDate: '2027-12-01' })
      .expect(201);
    const itineraryId = created.body._id as string;

    const days = Array.from({ length: 60 }, (_, index) => ({
      _id: new Types.ObjectId(),
      order: index + 1,
      cityId: 'cairo',
      notes: index === 0 ? 'Arrive in Cairo' : `Day ${index + 1} exploration`,
      activities: [
        {
          _id: new Types.ObjectId(),
          name: `Stop ${index + 1}`,
          description: 'Guided walk',
          time: '10:00',
          costMinor: 1500,
          currency: 'USD',
          images: [],
        },
      ],
      budgets: [],
      linkedBookings: [],
    }));
    await harness.connection
      .collection('itineraries')
      .updateOne({ _id: new Types.ObjectId(itineraryId) }, { $set: { days } });

    await other.agent.get(`/api/itineraries/${itineraryId}/pdf`).expect(403);

    const pdfRes = await owner.agent
      .get(`/api/itineraries/${itineraryId}/pdf`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.headers['content-disposition']).toContain(`itinerary-${itineraryId}.pdf`);
    const bytes = pdfRes.body as Buffer;
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  it('ACC-07: forgot-password supersedes older tokens, resets password, rejects replay and revokes all sessions', async () => {
    const user = await registerUser(harness, { password: 'OldPassword1' });

    // Unknown email still returns 200 without revealing account existence.
    await newAgent(harness)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' })
      .expect(200);

    await newAgent(harness).post('/api/auth/forgot-password').send({ email: user.email }).expect(200);
    const firstFile = readdirSync(outbox)[0];
    const firstToken = decodeURIComponent(
      readFileSync(join(outbox, firstFile), 'utf8').match(/token=([^\s]+)/)![1],
    );

    rmSync(outbox, { recursive: true, force: true });
    await newAgent(harness).post('/api/auth/forgot-password').send({ email: user.email }).expect(200);
    const secondFile = readdirSync(outbox)[0];
    const secondToken = decodeURIComponent(
      readFileSync(join(outbox, secondFile), 'utf8').match(/token=([^\s]+)/)![1],
    );

    // Superseded first token is rejected.
    await newAgent(harness)
      .post('/api/auth/reset-password')
      .send({ token: firstToken, newPassword: 'NewPassword2' })
      .expect(400);

    // Latest token succeeds and kills existing sessions.
    await newAgent(harness)
      .post('/api/auth/reset-password')
      .send({ token: secondToken, newPassword: 'NewPassword2' })
      .expect(200);

    await user.agent.get('/api/auth/me').expect(401);

    // Replay of consumed token is rejected.
    await newAgent(harness)
      .post('/api/auth/reset-password')
      .send({ token: secondToken, newPassword: 'AnotherPass3' })
      .expect(400);

    await newAgent(harness)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'NewPassword2' })
      .expect(200);
  });

  it('ACC-02: blocks unverified users from flight & hotel booking until verified via email link', async () => {
    const admin = await createAdmin(harness);
    const airline = await admin.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS' }).expect(201);
    const flightMod = await seedReadyModerator(harness, airline.body.id);
    const flight = await flightMod
      .post('/api/flights')
      .send({
        flightNumber: 'MS900',
        departureAirportId: 'CAI',
        arrivalAirportId: 'JFK',
        departureLocal: '2027-12-01T10:00',
        arrivalLocal: '2027-12-01T14:00',
      })
      .expect(201);
    const withCabin = await flightMod
      .post(`/api/flights/${flight.body.id}/cabins`)
      .send({ cabinClass: 'economy', capacity: 10, priceMinor: 100_000 })
      .expect(201);
    const cabinId = withCabin.body.cabins[0].id as string;

    const hotel = await admin.post('/api/hotels').send(hotelBody()).expect(201);
    const hotelMod = await createHotelModerator(harness, hotel.body.id);
    const room = await hotelMod
      .post(`/api/hotels/${hotel.body.id}/rooms`)
      .send(roomBody({ roomNumber: '101' }))
      .expect(201);
    await hotelMod
      .post(`/api/hotels/${hotel.body.id}/rooms/${room.body.id}/availability`)
      .send({ from: day(1), to: day(10) })
      .expect(201);

    const user = await registerUser(harness);
    await harness.connection
      .collection('users')
      .updateOne({ _id: new Types.ObjectId(user.id) }, { $unset: { emailVerifiedAt: '' } });

    const flightDenied = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [{ flightId: flight.body.id, cabinId }],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
      })
      .expect(403);
    expect(flightDenied.body.error).toBe('EMAIL_NOT_VERIFIED');

    const hotelDenied = await user.agent
      .post('/api/hotel-bookings')
      .send({
        hotelId: hotel.body.id,
        checkIn: day(2),
        checkOut: day(4),
        rooms: [{ roomId: room.body.id, adults: 1, childAges: [] }],
      })
      .expect(403);
    expect(hotelDenied.body.error).toBe('EMAIL_NOT_VERIFIED');

    await newAgent(harness)
      .post('/api/auth/resend-verification')
      .send({ email: user.email })
      .expect(200);
    const outboxFile = readdirSync(outbox)[0];
    const token = decodeURIComponent(
      readFileSync(join(outbox, outboxFile), 'utf8').match(/token=([^\s]+)/)![1],
    );

    await newAgent(harness).get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`).expect(200);
    await newAgent(harness).get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`).expect(400);

    await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [{ flightId: flight.body.id, cabinId }],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
      })
      .expect(201);
    await user.agent
      .post('/api/hotel-bookings')
      .send({
        hotelId: hotel.body.id,
        checkIn: day(2),
        checkOut: day(4),
        rooms: [{ roomId: room.body.id, adults: 1, childAges: [] }],
      })
      .expect(201);
  });
});
