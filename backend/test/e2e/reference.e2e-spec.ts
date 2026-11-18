import { Harness, createHarness, newAgent, resetDatabase } from './harness';

describe('Reference data (GEN-05, GEN-12)', () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
  });

  it('serves countries and cities to an anonymous caller with the list envelope', async () => {
    const countries = await newAgent(harness).get('/api/reference/countries').expect(200);
    expect(countries.body.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    expect(countries.body.data).toHaveLength(3);
    expect(countries.body.data[0]).toHaveProperty('_id');

    const cities = await newAgent(harness).get('/api/reference/cities').expect(200);
    expect(cities.body.data[0]).toMatchObject({ _id: expect.any(String), countryCode: expect.any(String) });
  });

  it('derives the supported currencies from Countries.csv with per-currency exponents', async () => {
    const response = await newAgent(harness).get('/api/reference/currencies').expect(200);

    const entries = response.body.data as Array<{ code: string; exponent: number }>;
    expect(entries.map((entry) => entry.code)).toEqual(['EGP', 'JPY', 'USD']);
    expect(entries.find((entry) => entry.code === 'JPY')?.exponent).toBe(0);
    expect(entries.find((entry) => entry.code === 'EGP')?.exponent).toBe(2);
    expect(response.body.meta.total).toBe(3);
  });

  it('ignores a client-supplied limit and keeps page size 10 (GEN-05)', async () => {
    const response = await newAgent(harness).get('/api/reference/currencies?limit=50&page=1').expect(200);
    expect(response.body.meta.limit).toBe(10);
  });

  it('returns an empty page with meta past the end, never a 404', async () => {
    const response = await newAgent(harness).get('/api/reference/countries?page=9').expect(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta.page).toBe(9);
    expect(response.body.meta.totalPages).toBe(1);
  });
});
