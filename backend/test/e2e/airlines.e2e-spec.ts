import { Agent, Harness, createAdmin, createHarness, newAgent, resetDatabase } from './harness';
import { createModerator } from './flight-fixtures';

/**
 * FLT-01, FLT-08, FLT-09: the airline profile endpoints and the two policy
 * writers. Airports are read in flights.e2e-spec.ts with the flights module.
 */
describe('Airlines, policies and airports (FLT-01, FLT-02, FLT-08, FLT-09)', () => {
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

  function postAirline(overrides: Record<string, unknown> = {}) {
    return admin.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS', ...overrides });
  }

  it('FLT-01: an admin creates a profile with no tiers and policyVersion 1', async () => {
    const created = await postAirline().expect(201);

    expect(created.body).toMatchObject({
      id: expect.any(String),
      name: 'EgyptAir',
      code: 'MS',
      isActive: true,
      cancellationTiers: [],
      policyVersion: 1,
    });
    expect(created.body.baggagePolicy).toBeUndefined();

    const read = await admin.get(`/api/airlines/${created.body.id}`).expect(200);
    expect(read.body.code).toBe('MS');

    // Airline profiles are authenticated reads; only airports are public.
    await newAgent(harness).get(`/api/airlines/${created.body.id}`).expect(401);
  });

  it('FLT-01: a code is unique regardless of case and must be 2-4 letters', async () => {
    await postAirline().expect(201);

    const duplicate = await postAirline({ name: 'Other', code: 'ms' }).expect(409);
    expect(duplicate.body.error).toBe('DUPLICATE');

    const tooLong = await postAirline({ name: 'Other', code: 'MSAB1' }).expect(400);
    expect(tooLong.body.error).toBe('VALIDATION_FAILED');
  });

  it('FLT-01: only an admin creates a profile, and an unknown field is rejected', async () => {
    const stranger = await newAgent(harness);
    await stranger.post('/api/airlines').send({ name: 'EgyptAir', code: 'MS' }).expect(401);

    const moderatorless = await createModerator(harness, '64b7f0a3a2b1c4d5e6f70001');
    await moderatorless.post('/api/airlines').send({ name: 'Other', code: 'OT' }).expect(403);

    const unknown = await postAirline({ surprise: true }).expect(400);
    expect(unknown.body.error).toBe('VALIDATION_FAILED');
  });

  it('FLT-01: the owning moderator edits the profile, nobody else does', async () => {
    const owned = await postAirline({ name: 'Owned', code: 'OW' }).expect(201);
    const other = await postAirline({ name: 'Other', code: 'OT' }).expect(201);
    const moderator = await createModerator(harness, owned.body.id);

    await moderator.patch(`/api/airlines/${other.body.id}`).send({ name: 'Hijacked' }).expect(403);

    const renamed = await moderator
      .patch(`/api/airlines/${owned.body.id}`)
      .send({ name: 'Renamed', logoUrl: 'https://cdn.example.com/ow.png' })
      .expect(200);
    expect(renamed.body).toMatchObject({
      name: 'Renamed',
      code: 'OW',
      logoUrl: 'https://cdn.example.com/ow.png',
    });

    // An admin is not the owning moderator of a provider profile.
    await admin.patch(`/api/airlines/${owned.body.id}`).send({ name: 'Admin edit' }).expect(403);
  });

  it('FLT-08: the extra-bag price must be strictly positive and bumps the version', async () => {
    const created = await postAirline().expect(201);
    const moderator = await createModerator(harness, created.body.id);

    await moderator
      .put(`/api/airlines/${created.body.id}/baggage-policy`)
      .send({ freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 0, maxExtraBags: 2 })
      .expect(400);

    const ok = await moderator
      .put(`/api/airlines/${created.body.id}/baggage-policy`)
      .send({ freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 })
      .expect(200);
    expect(ok.body).toMatchObject({
      baggagePolicy: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 },
      policyVersion: 2,
    });
  });

  it('FLT-09: cancellation thresholds are unique integers within 0-100%', async () => {
    const created = await postAirline().expect(201);
    const moderator = await createModerator(harness, created.body.id);

    const duplicated = await moderator
      .put(`/api/airlines/${created.body.id}/cancellation-policy`)
      .send({
        cancellationTiers: [
          { daysBefore: 7, refundPercent: 75 },
          { daysBefore: 7, refundPercent: 50 },
        ],
      })
      .expect(400);
    expect(duplicated.body.error).toBe('VALIDATION_FAILED');

    await moderator
      .put(`/api/airlines/${created.body.id}/cancellation-policy`)
      .send({ cancellationTiers: [{ daysBefore: 7, refundPercent: 101 }] })
      .expect(400);

    const ok = await moderator
      .put(`/api/airlines/${created.body.id}/cancellation-policy`)
      .send({
        cancellationTiers: [
          { daysBefore: 14, refundPercent: 100 },
          { daysBefore: 7, refundPercent: 75 },
        ],
      })
      .expect(200);
    expect(ok.body.cancellationTiers).toEqual([
      { daysBefore: 14, refundPercent: 100 },
      { daysBefore: 7, refundPercent: 75 },
    ]);
  });
});
