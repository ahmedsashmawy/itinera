import { hash } from '@node-rs/argon2';
import { Types } from 'mongoose';
import { Agent, Harness, createAdmin, newAgent } from './harness';

/**
 * Shared fixtures for the P3 e2e specs. P4's booking writer and P7's refund
 * writer are not merged yet, so booking rows and refund rows that P3 only reads
 * or flips are inserted raw here; the service still reaches them through its
 * typed ports.
 */

interface AirportRow {
  _id: string;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
}

export const AIRPORTS: AirportRow[] = [
  { _id: 'CAI', name: 'Cairo International', cityId: 'cairo', countryCode: 'EG', timeZone: 'Africa/Cairo' },
  { _id: 'JFK', name: 'John F. Kennedy', cityId: 'new_york', countryCode: 'US', timeZone: 'America/New_York' },
  { _id: 'LHR', name: 'Heathrow', cityId: 'london', countryCode: 'GB', timeZone: 'Europe/London' },
];

export async function seedAirports(harness: Harness): Promise<void> {
  await harness.connection.collection<AirportRow>('airports').insertMany(AIRPORTS);
}

/** An admin session plus an airline row, the pair every flight test starts from. */
export async function seedAirline(harness: Harness): Promise<{ admin: Agent; airlineId: string }> {
  const admin = await createAdmin(harness);
  const created = await admin
    .post('/api/airlines')
    .send({ name: 'EgyptAir', code: 'MS' })
    .expect(201);
  return { admin, airlineId: created.body.id as string };
}

/**
 * A moderator is a normal user row bound to an airline, created by P2. The
 * session claims carry the role but not the binding, so the row matters.
 */
export async function createModerator(harness: Harness, providerId: string): Promise<Agent> {
  const email = `p3-mod-${new Types.ObjectId().toHexString()}@travel.local`;
  const now = new Date();

  await harness.connection.collection('users').insertOne({
    name: 'Airline Moderator',
    email,
    passwordHash: await hash('ModPass1'),
    preferredCurrency: 'USD',
    role: 'moderator',
    providerType: 'airline',
    providerId: new Types.ObjectId(providerId),
    status: 'active',
    mustChangePassword: false,
    consentAcceptedAt: now,
    emailVerifiedAt: now,
    failedLoginAttempts: 0,
    createdAt: now,
    updatedAt: now,
  });

  const agent = newAgent(harness);
  await agent.post('/api/auth/login').send({ email, password: 'ModPass1' }).expect(200);
  return agent;
}

/** A moderator whose airline has a complete baggage policy, ready to create flights. */
export async function seedReadyModerator(
  harness: Harness,
  airlineId: string,
): Promise<Agent> {
  const moderator = await createModerator(harness, airlineId);
  await moderator
    .put(`/api/airlines/${airlineId}/baggage-policy`)
    .send({ freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 })
    .expect(200);
  return moderator;
}

export function flightBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    flightNumber: 'MS801',
    departureAirportId: 'CAI',
    arrivalAirportId: 'JFK',
    departureLocal: '2026-12-01T10:00',
    arrivalLocal: '2026-12-01T14:00',
    ...overrides,
  };
}

export async function createFlight(
  moderator: Agent,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; cabins: Array<{ id: string; capacity: number }> }> {
  const response = await moderator.post('/api/flights').send(flightBody(overrides)).expect(201);
  return response.body as { id: string; cabins: Array<{ id: string; capacity: number }> };
}

export async function addCabin(
  moderator: Agent,
  flightId: string,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; capacity: number }> {
  const response = await moderator
    .post(`/api/flights/${flightId}/cabins`)
    .send({ cabinClass: 'economy', capacity: 12, priceMinor: 450_000, ...overrides })
    .expect(201);
  const cabins = response.body.cabins as Array<{ id: string; capacity: number }>;
  return cabins[cabins.length - 1];
}

export interface BookingFixture {
  flightId: string;
  cabinId: string;
  userId?: string;
  cabinClass?: string;
  status?: 'confirmed' | 'pending_payment' | 'cancelled';
  held?: boolean;
  reference?: string;
  passengers?: Array<{ name: string; passengerType?: 'adult' | 'child' | 'infant'; seatNo?: string }>;
  totalMinor?: number;
  /** A round trip passes two legs; the first defaults to `flightId`/`cabinId`. */
  segments?: Array<{ flightId: string; cabinId: string; cabinClass?: string }>;
  heldSeats?: Array<{ flightId: Types.ObjectId; cabinId: Types.ObjectId; count: number }>;
}

export function bookingId(): Types.ObjectId {
  return new Types.ObjectId();
}

/** Writes one P4-shaped `flight_bookings` row and returns its id. */
export async function insertBooking(harness: Harness, fixture: BookingFixture): Promise<string> {
  const id = bookingId();

  await harness.connection.collection('flight_bookings').insertOne({
    _id: id,
    // The last six hex characters are ObjectId's counter, so two fixtures in the
    // same second still get distinct references; the first six are the timestamp
    // and would collide on the unique index.
    reference: fixture.reference ?? `TRV${id.toHexString().slice(-6).toUpperCase()}`,
    userId: new Types.ObjectId(fixture.userId ?? new Types.ObjectId().toHexString()),
    status: fixture.status ?? 'confirmed',
    held: fixture.held ?? false,
    segments: (
      fixture.segments ?? [
        { flightId: fixture.flightId, cabinId: fixture.cabinId, cabinClass: fixture.cabinClass ?? 'economy' },
      ]
    ).map((segment) => ({
      flightId: new Types.ObjectId(segment.flightId),
      cabinId: new Types.ObjectId(segment.cabinId),
      cabinClass: segment.cabinClass ?? 'economy',
    })),
    passengers: fixture.passengers ?? [{ name: 'Amira Hassan' }],
    totalMinor: fixture.totalMinor ?? 450_000,
    heldSeats:
      fixture.heldSeats ??
      (fixture.held
        ? [
            {
              flightId: new Types.ObjectId(fixture.flightId),
              cabinId: new Types.ObjectId(fixture.cabinId),
              count: fixture.passengers?.length ?? 1,
            },
          ]
        : []),
    createdAt: new Date(),
  });

  return id.toHexString();
}
