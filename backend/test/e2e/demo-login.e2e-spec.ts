import { ConfigService } from '@nestjs/config';
import { hash } from '@node-rs/argon2';
import { Types } from 'mongoose';
import { DEMO_ACCOUNTS, DEMO_ROLES, DemoRole } from '../../src/seed/demo-accounts';
import {
  Harness,
  TEST_PASSWORD,
  createHarness,
  newAgent,
  resetDatabase,
  sessionCookie,
} from './harness';

/**
 * ACC-04 bonus: POST /api/auth/demo-login. The gate is read from ConfigService
 * on every request, so the suite flips it at runtime instead of booting a
 * second app (ConfigModule validates the environment once, when AppModule is
 * imported, and a second harness in this file would reuse that snapshot).
 */
describe('Demo login (ACC-04 bonus)', () => {
  let harness: Harness;
  let config: ConfigService;
  const originalDemoMode = process.env.DEMO_MODE;

  beforeAll(async () => {
    // Pin the flag before AppModule is imported so a local .env cannot leak in.
    process.env.DEMO_MODE = 'false';
    harness = await createHarness();
    config = harness.app.get(ConfigService);
  });

  afterAll(async () => {
    if (originalDemoMode === undefined) {
      delete process.env.DEMO_MODE;
    } else {
      process.env.DEMO_MODE = originalDemoMode;
    }
    await harness?.close();
  });

  beforeEach(async () => {
    config.set('DEMO_MODE', false);
    await resetDatabase(harness.connection);
    await seedDemoAccounts(harness);
  });

  it('answers 404 without cookies while DEMO_MODE is off', async () => {
    const response = await newAgent(harness)
      .post('/api/auth/demo-login')
      .send({ role: 'traveler' })
      .expect(404);

    expect(response.body).toMatchObject({ statusCode: 404, error: 'NOT_FOUND' });
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it.each([...DEMO_ROLES])('signs in the %s persona when DEMO_MODE is on', async (role: DemoRole) => {
    config.set('DEMO_MODE', true);
    const account = DEMO_ACCOUNTS[role];
    const agent = newAgent(harness);

    const response = await agent.post('/api/auth/demo-login').send({ role }).expect(200);

    expect(response.body).toMatchObject({
      email: account.email,
      name: account.name,
      role: account.role,
      status: 'active',
      providerType: account.providerType ?? null,
    });
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('password');

    const cookies = response.headers['set-cookie'] as unknown as string[];
    const access = cookies.find((cookie) => cookie.startsWith('access='));
    const refresh = cookies.find((cookie) => cookie.startsWith('refresh='));
    expect(access).toContain('HttpOnly');
    expect(refresh).toContain('HttpOnly');
    expect(sessionCookie(response, 'access')).toBeTruthy();
    expect(sessionCookie(response, 'refresh')).toBeTruthy();

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body).toMatchObject({ email: account.email, role: account.role });
  });

  it('rejects an unknown persona with VALIDATION_FAILED', async () => {
    config.set('DEMO_MODE', true);
    const response = await newAgent(harness)
      .post('/api/auth/demo-login')
      .send({ role: 'superadmin' })
      .expect(400);

    expect(response.body.error).toBe('VALIDATION_FAILED');
    expect(response.headers['set-cookie']).toBeUndefined();
  });
});

/** Mirrors the seed: one active account per showcase persona. */
async function seedDemoAccounts(harness: Harness): Promise<void> {
  const passwordHash = await hash(TEST_PASSWORD);
  const now = new Date();
  const users = DEMO_ROLES.map((role) => {
    const account = DEMO_ACCOUNTS[role];
    return {
      name: account.name,
      email: account.email.toLowerCase(),
      passwordHash,
      preferredCurrency: 'USD',
      role: account.role,
      ...(account.providerType
        ? { providerType: account.providerType, providerId: new Types.ObjectId() }
        : {}),
      status: 'active',
      mustChangePassword: false,
      consentAcceptedAt: now,
      emailVerifiedAt: now,
      failedLoginAttempts: 0,
      createdAt: now,
      updatedAt: now,
    };
  });

  await harness.connection.collection('users').insertMany(users);
}
