import { readFileSync } from 'fs';
import { resolve } from 'path';

import { parseCsv } from '../../../src/seed/seed.service';
import { Harness, createHarness, newAgent } from '../harness';

interface OpenApiOperation {
  summary?: string;
  tags?: string[];
  security?: Array<Record<string, string[]>>;
  responses?: Record<string, unknown>;
}
interface OpenApiDoc {
  paths: Record<string, Record<string, OpenApiOperation>>;
}

/**
 * The Swagger audit for lane P6, the same bar as P5's (swagger-hotels.e2e-spec.ts):
 * the backend is graded through Swagger UI, so every P6 route in
 * docs/api/endpoints.csv is documented with its requirement ID, the Hotels tag, and
 * the access cookie unless it is one of the public reads (PLAN.md 6, auth matrix), and
 * the error responses a caller can get: 401 and 403 when a session is needed, 400 and
 * 404 when the path carries an id.
 */
describe('Swagger audit (P6 hotel booking lane)', () => {
  let harness: Harness;
  let document: OpenApiDoc;

  const rows = parseCsv(
    readFileSync(resolve(__dirname, '..', '..', '..', '..', 'docs', 'api', 'endpoints.csv'), 'utf8'),
  ).filter((row) => row.owner === 'P6');
  const toOpenApi = (path: string) => path.replace(/:([A-Za-z]+)/g, '{$1}');
  const PUBLIC = new Set(['GET /api/hotels/search', 'GET /api/hotels/:id/rooms/available', 'GET /api/hotels/:id/reviews']);

  beforeAll(async () => {
    harness = await createHarness();
    document = (await newAgent(harness).get('/api/docs-json').expect(200)).body as OpenApiDoc;
  });
  afterAll(async () => {
    await harness?.close();
  });

  // 12 planned P6 routes + the GET /api/hotel-bookings/:id/review read (HTL-23/24).
  it('the contract table lists the 13 hotel booking routes the plan assigns to P6 (HTL-26 optional)', () => {
    expect(rows).toHaveLength(13);
  });

  it.each(rows.map((row) => [`${row.method} ${row.path}`, row] as const))(
    '%s is documented with its requirement ID, the Hotels tag and the right auth',
    (label, row) => {
      const operation = document.paths[toOpenApi(row.path)]?.[row.method.toLowerCase()];
      expect(operation).toBeDefined();

      const ids = row.requirements.split(',').map((id) => id.trim());
      expect(ids.some((id) => operation?.summary?.includes(id))).toBe(true);
      expect(operation?.tags).toEqual(['Hotels']);

      const cookie = (operation?.security ?? []).some((scheme) => 'access' in scheme);
      expect(cookie).toBe(!PUBLIC.has(label));

      const statuses = Object.keys(operation?.responses ?? {});
      expect(statuses.some((status) => status === '200' || status === '201')).toBe(true);
      if (!PUBLIC.has(label)) expect(statuses).toEqual(expect.arrayContaining(['401', '403']));
      if (row.path.includes(':id')) expect(statuses).toEqual(expect.arrayContaining(['400', '404']));
    },
  );
});
