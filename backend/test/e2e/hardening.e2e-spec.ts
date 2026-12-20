import type { NextFunction, Request, Response } from 'express';
import {
  REQUEST_ID_HEADER,
  requestContextMiddleware,
} from '../../src/common/http/request-context.middleware';
import { Harness, createHarness, newAgent } from './harness';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * Runs the middleware against a minimal request/response pair. Used for header
 * values a compliant HTTP client cannot put on the wire at all (CR/LF), which
 * the regular HTTP assertions below therefore cannot send.
 */
function requestIdAfterMiddleware(value: string): string | undefined {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    setHeader(name: string, headerValue: string) {
      headers[name.toLowerCase()] = headerValue;
    },
    on() {
      return res;
    },
  };
  const req = {
    method: 'GET',
    url: '/api/health',
    originalUrl: '/api/health',
    headers: { [REQUEST_ID_HEADER]: value },
  };
  const next: NextFunction = () => undefined;
  requestContextMiddleware(req as unknown as Request, res as unknown as Response, next);
  return headers[REQUEST_ID_HEADER];
}

/**
 * GEN-11 production hardening: helmet response headers, request correlation
 * ids, structured access logging, real throttling and the live health ping.
 */
describe('Hardening: helmet, request ids, throttling and health ping', () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('sends helmet security headers on API responses and drops x-powered-by', async () => {
    const res = await newAgent(harness).get('/api/health').expect(200);

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();

    const csp = res.headers['content-security-policy'];
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('keeps Swagger UI at /api/docs working without a blocking CSP', async () => {
    const res = await newAgent(harness).get('/api/docs').expect(200);

    expect(res.text).toMatch(/swagger/i);
    // The docs page loads its bundle and styles from a CDN and inlines scripts,
    // so CSP must stay off there; every other helmet header still applies.
    expect(res.headers['content-security-policy']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('generates a UUID X-Request-Id when the caller sends none', async () => {
    const first = await newAgent(harness).get('/api/health').expect(200);
    const second = await newAgent(harness).get('/api/health').expect(200);

    expect(first.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
    expect(second.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
    expect(first.headers[REQUEST_ID_HEADER]).not.toBe(second.headers[REQUEST_ID_HEADER]);
  });

  it('echoes a valid caller-provided X-Request-Id verbatim', async () => {
    const provided = 'web-6f1c0a1b.retry_2';
    const res = await newAgent(harness)
      .get('/api/health')
      .set('x-request-id', provided)
      .expect(200);

    expect(res.headers[REQUEST_ID_HEADER]).toBe(provided);

    // 128 characters is the longest accepted id.
    const longest = 'a'.repeat(128);
    const resLongest = await newAgent(harness)
      .get('/api/health')
      .set('x-request-id', longest)
      .expect(200);
    expect(resLongest.headers[REQUEST_ID_HEADER]).toBe(longest);
  });

  it('replaces invalid, empty and oversized X-Request-Id values with a generated UUID', async () => {
    const invalidValues = ['bad id with spaces', 'id;still-not-safe', 'x'.repeat(129), ''];

    for (const value of invalidValues) {
      const res = await newAgent(harness)
        .get('/api/health')
        .set('x-request-id', value)
        .expect(200);
      expect(res.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
    }

    // CR/LF cannot cross a compliant HTTP client (Node rejects the header
    // before it is sent), so the middleware is exercised directly here.
    for (const value of ['safe-id\r\nX-Injected: 1', 'line1\nline2', 'tab\tid']) {
      expect(requestIdAfterMiddleware(value)).toMatch(UUID_V4);
    }
  });

  it('GET /api/health pings MongoDB and reports the latency', async () => {
    const res = await newAgent(harness).get('/api/health').expect(200);

    expect(res.body).toMatchObject({ status: 'ok', db: 'connected' });
    expect(typeof res.body.latencyMs).toBe('number');
    expect(res.body.latencyMs).toBeGreaterThanOrEqual(0);
    expect(typeof res.body.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
  });

  it('health is exempt from throttling even when the limiter is enforced', async () => {
    const agent = newAgent(harness);
    for (let i = 0; i < 125; i += 1) {
      const res = await agent.get('/api/health').set('x-test-enforce-throttle', 'true').expect(200);
      expect(res.body.status).toBe('ok');
    }
  });

  it('returns a real 429 RATE_LIMITED once the flights search limit is exhausted', async () => {
    const url =
      '/api/flights/search?departureAirportId=CAI&arrivalAirportId=DXB&departureDate=2030-01-10&adults=1';
    const agent = newAgent(harness);

    for (let i = 0; i < 30; i += 1) {
      const res = await agent.get(url).set('x-test-enforce-throttle', 'true');
      expect(res.status).not.toBe(429);
    }

    const limited = await agent.get(url).set('x-test-enforce-throttle', 'true');
    expect(limited.status).toBe(429);
    expect(limited.body.error).toBe('RATE_LIMITED');
    expect(limited.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
  });
});
