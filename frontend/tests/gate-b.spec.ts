import { expect, test, type APIRequestContext } from '@playwright/test';

/**
 * M2 Gate B vertical slice (docs/PLAN_M2.md:29). Tracker: issue #248.
 *
 * Each step is `test.fixme` until its partner route lands on develop:
 * P4 /flights, /flights/book, /bookings/flights/[id]; P5/P6 /hotels, /hotels/[id],
 * /bookings/hotels/[id]; P7 /checkout/[type]/[bookingId]. Flip a step to `test`
 * once its route is merged.
 *
 * Prerequisites: backend seeded and running with EMAIL_VERIFICATION_REQUIRED=false
 * (holds otherwise return 403 EMAIL_NOT_VERIFIED), Stripe test keys plus
 * `stripe listen --forward-to localhost:3000/api/payments/webhook`, and `next dev`
 * on PLAYWRIGHT_BASE_URL.
 */

const BACKEND_URL = (process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const TEST_PASSWORD = 'GateB-pass1';

const STRIPE_TEST_CARD = {
  number: '4242 4242 4242 4242',
  expiry: '12/30',
  cvc: '424',
  postalCode: '10001',
} as const;

interface Traveler {
  id: string;
  email: string;
  password: string;
}

interface Paged<T> {
  data: T[];
  meta: { page: number; totalPages: number; total: number };
}

function uniqueEmail(prefix: string): string {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${suffix}@example.com`;
}

async function ensureBackendHealthy(request: APIRequestContext): Promise<void> {
  const res = await request.get(`${BACKEND_URL}/api/health`);
  expect(res.ok(), `backend not healthy at ${BACKEND_URL}/api/health`).toBeTruthy();
}

/** Registers a fresh traveler through the API so every run uses a unique account. */
async function registerTravelerViaApi(
  request: APIRequestContext,
  prefix = 'gate-b',
): Promise<Traveler> {
  const email = uniqueEmail(prefix);
  const res = await request.post(`${BACKEND_URL}/api/auth/register`, {
    data: { name: 'Gate B Traveler', email, password: TEST_PASSWORD, consentAccepted: true },
  });
  expect(res.status(), await res.text()).toBe(201);
  const body = (await res.json()) as { id: string; emailVerifiedAt?: string | null };
  expect(
    body.emailVerifiedAt,
    'registered user is unverified: run the backend with EMAIL_VERIFICATION_REQUIRED=false',
  ).toBeTruthy();
  return { id: body.id, email, password: TEST_PASSWORD };
}

/**
 * Public flight search. Both search endpoints require route/date params, so the
 * caller passes the query string; fill it from P4's /flights URL contract when step 1 lands.
 */
async function searchFlights(request: APIRequestContext, query: string): Promise<Paged<{ _id: string }>> {
  const res = await request.get(`${BACKEND_URL}/api/flights/search?${query}`);
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()) as Paged<{ _id: string }>;
}

/** Public hotel search; query string from P6's /hotels URL contract. */
async function searchHotels(request: APIRequestContext, query: string): Promise<Paged<{ _id: string }>> {
  const res = await request.get(`${BACKEND_URL}/api/hotels/search?${query}`);
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()) as Paged<{ _id: string }>;
}

test.describe.serial('M2 Gate B - Playwright vertical slice', () => {
  let traveler: Traveler;

  test.beforeAll(async ({ request }) => {
    await ensureBackendHealthy(request);
    traveler = await registerTravelerViaApi(request);
  });

  test.fixme('1. guest flight search (/flights) and hotel search (/hotels)', async ({ page, request }) => {
    // TODO(P4/P6): real query strings once /flights and /hotels URL state is merged.
    await searchFlights(request, 'departureAirportId=CAI&arrivalAirportId=LHR');
    await searchHotels(request, 'country=EG');
    await page.goto('/flights');
    await page.goto('/hotels');
  });

  test.fixme('2. ACC-10 login redirect to /login?next= and return', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(traveler.email);
    await page.getByLabel('Password').fill(traveler.password);
  });

  test.fixme('3. flight hold and passenger completion (/flights/book)', async ({ page }) => {
    await page.goto('/flights/book');
  });

  test.fixme('4. hotel multi-room hold (/hotels/[id])', async ({ page }) => {
    await page.goto('/hotels');
  });

  test.fixme('5. provider policy acceptance (/checkout/[type]/[bookingId])', async ({ page }) => {
    await page.goto('/bookings');
  });

  test.fixme('6. Stripe PaymentElement checkout confirmed by webhook', async ({ page }) => {
    await page.goto('/bookings');
    expect(STRIPE_TEST_CARD.number).toBe('4242 4242 4242 4242');
  });

  test.fixme('7. booking detail (/bookings/flights/[id], /bookings/hotels/[id])', async ({ page }) => {
    await page.goto('/bookings');
  });

  test.fixme('8. tier refund preview and cancel', async ({ page }) => {
    await page.goto('/bookings');
  });
});
