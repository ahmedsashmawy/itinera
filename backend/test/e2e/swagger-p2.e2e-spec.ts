import { readFileSync } from 'fs';
import { resolve } from 'path';

import { parseCsv } from '../../src/seed/seed.service';
import { Harness, createHarness, newAgent } from './harness';

type Operation = {
  summary?: string;
  tags?: string[];
  responses?: Record<string, { content?: Record<string, { schema?: { example?: unknown } }> }>;
};
type OpenApiDoc = {
  paths: Record<string, Record<string, Operation>>;
  tags?: Array<{ name: string }>;
};

/** The five routes P3/P5/P7/P8 will host once those lanes land. */
const HOSTED_ELSEWHERE = new Set([
  'POST /api/airlines/{id}/logo',
  'POST /api/hotels/{id}/images',
  'DELETE /api/hotels/{id}/images/{imageId}',
  'POST /api/posts/{id}/images',
  'POST /api/activities/{id}/images',
]);

function hasExample(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  if ('example' in node && (node as { example?: unknown }).example !== undefined) return true;
  return Object.values(node).some((value) => hasExample(value));
}

describe('Swagger audit (P2 owned surface)', () => {
  let harness: Harness;
  let document: OpenApiDoc;

  const csvRows = parseCsv(
    readFileSync(resolve(__dirname, '..', '..', '..', 'docs', 'api', 'endpoints.csv'), 'utf8'),
  );
  const p2Routes = csvRows
    .filter((row) => row.owner.startsWith('P2'))
    .map((row) => ({
      key: `${row.method} ${row.path.replace(/:([A-Za-z]+)/g, '{$1}')}`,
      ids: row.requirements.split(',').map((id) => id.trim()),
    }))
    .filter((row) => !HOSTED_ELSEWHERE.has(row.key));

  beforeAll(async () => {
    harness = await createHarness();
    const res = await newAgent(harness).get('/api/docs-json').expect(200);
    document = res.body as OpenApiDoc;
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('finds the 18 P2 routes that P2 hosts', () => {
    expect(p2Routes).toHaveLength(18);
  });

  it('declares the TitleCase P2 tags', () => {
    const declared = new Set((document.tags ?? []).map((tag) => tag.name));
    for (const tag of ['Admin', 'Notifications', 'Reports', 'Media', 'Audit']) {
      expect(declared.has(tag)).toBe(true);
    }
  });

  it.each(p2Routes.map((row) => [row.key, row] as const))(
    '%s carries its requirement ID, a TitleCase tag and an example',
    (_label, row) => {
      const [method, path] = row.key.split(' ');
      const operation = document.paths[path]?.[method.toLowerCase()];
      expect(operation).toBeDefined();
      expect(row.ids.some((id) => operation?.summary?.includes(id))).toBe(true);

      const declared = new Set((document.tags ?? []).map((tag) => tag.name));
      const tags = operation?.tags ?? [];
      expect(tags.length).toBeGreaterThan(0);
      for (const tag of tags) expect(declared.has(tag)).toBe(true);
      for (const tag of tags) {
        expect(tag[0]).toBe(tag[0].toUpperCase());
      }

      expect(hasExample(operation!)).toBe(true);
    },
  );
});
