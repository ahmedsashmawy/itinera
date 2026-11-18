import { Harness, createHarness, newAgent, TEST_PASSWORD } from '../e2e/harness';

/**
 * Gate B spec 1 (PLAN.md 4.1): register, then login sets httpOnly cookies.
 * The remaining eight specs belong to P4, P6 and P7 and land in this folder;
 * `npm run e2e:vertical` is the single gate command and must exit 0 on develop.
 */
describe('Vertical spec 1 - registration and login cookies', () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('registers, then logs in and receives both cookies as httpOnly', async () => {
    const email = 'gate-b@example.com';
    const registerAgent = newAgent(harness);

    const registered = await registerAgent
      .post('/api/auth/register')
      .send({ name: 'Gate B', email, password: TEST_PASSWORD, consentAccepted: true })
      .expect(201);
    expect(registered.body.role).toBe('user');

    const loginAgent = newAgent(harness);
    const loginResponse = await loginAgent
      .post('/api/auth/login')
      .send({ email, password: TEST_PASSWORD })
      .expect(200);

    const cookies = loginResponse.headers['set-cookie'] as unknown as string[];
    expect(cookies.find((cookie) => cookie.startsWith('access='))).toContain('HttpOnly');
    expect(cookies.find((cookie) => cookie.startsWith('refresh='))).toContain('HttpOnly');

    const me = await loginAgent.get('/api/auth/me').expect(200);
    expect(me.body).toMatchObject({ email, role: 'user' });
  });
});
