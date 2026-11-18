import request from 'supertest';
import { AppError } from '../../src/common/errors/app-error';
import { JobLeaseService } from '../../src/common/leases/job-lease.service';
import { TransactionRunner } from '../../src/common/transactions/transaction-runner.service';
import {
  Harness,
  createHarness,
  newAgent,
  registerUser,
  resetDatabase,
  sessionCookie,
} from './harness';

describe('Platform primitives and session mechanics', () => {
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

  it('commits and rolls back multi-document writes inside TransactionRunner', async () => {
    const runner = harness.app.get(TransactionRunner);
    const collection = harness.connection.collection<{ key: string }>('tx_probe');

    await runner.run(async (session) => {
      await collection.insertOne({ key: 'committed-1' }, { session });
      await collection.insertOne({ key: 'committed-2' }, { session });
    });
    expect(await collection.countDocuments({ key: { $regex: /^committed-/ } })).toBe(2);

    await expect(
      runner.run(async (session) => {
        await collection.insertOne({ key: 'rolled-back' }, { session });
        throw new AppError('INSUFFICIENT_SEATS', 'Forced abort.');
      }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_SEATS' });

    expect(await collection.countDocuments({ key: 'rolled-back' })).toBe(0);
  });

  it('prevents concurrent overlapping runs of the same job lease and releases on exit', async () => {
    const leases = harness.app.get(JobLeaseService);
    let releaseFirst!: () => void;
    const firstEntered = new Promise<void>((resolve) => {
      void leases.runIfAcquired('probe_job', 30_000, async () => {
        resolve();
        await new Promise<void>((done) => {
          releaseFirst = done;
        });
      });
    });

    await firstEntered;
    const secondRan = await leases.runIfAcquired('probe_job', 30_000, async () => {});
    expect(secondRan).toBe(false);

    releaseFirst();
    await new Promise((resolve) => setTimeout(resolve, 30));

    let thirdBodyRan = false;
    const thirdRan = await leases.runIfAcquired('probe_job', 30_000, async () => {
      thirdBodyRan = true;
    });
    expect(thirdRan).toBe(true);
    expect(thirdBodyRan).toBe(true);
  });

  it('throttles lastActivityAt writes to 60s and revokes sessions idle over 30m (ADR-0005)', async () => {
    const user = await registerUser(harness);
    const sessions = harness.connection.collection('sessions');
    const initial = await sessions.findOne({});
    const initialActivity = new Date(initial?.lastActivityAt as Date);

    await user.agent.get('/api/auth/me').expect(200);
    await new Promise((resolve) => setTimeout(resolve, 40));
    const withinThrottle = await sessions.findOne({});
    expect(new Date(withinThrottle?.lastActivityAt as Date).getTime()).toBe(initialActivity.getTime());

    const ninetySecondsAgo = new Date(Date.now() - 90_000);
    await sessions.updateMany({}, { $set: { lastActivityAt: ninetySecondsAgo } });
    await user.agent.get('/api/auth/me').expect(200);

    let updated = ninetySecondsAgo;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const doc = await sessions.findOne({});
      updated = new Date(doc?.lastActivityAt as Date);
      if (updated.getTime() > ninetySecondsAgo.getTime()) break;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    expect(updated.getTime()).toBeGreaterThan(ninetySecondsAgo.getTime());

    await sessions.updateMany({}, { $set: { lastActivityAt: new Date(Date.now() - 31 * 60 * 1000) } });
    const idleResponse = await user.agent.get('/api/auth/me').expect(401);
    expect(idleResponse.body.error).toBe('AUTH_REQUIRED');

    const afterIdle = await sessions.findOne({});
    expect(afterIdle?.revokedAt).toBeDefined();
  });

  it('allows only one concurrent refresh call to rotate the same refresh jti', async () => {
    const user = await registerUser(harness);
    const loginRes = await newAgent(harness)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
    const refreshToken = sessionCookie(loginRes, 'refresh');
    expect(refreshToken).toBeTruthy();

    const [first, second] = await Promise.all([
      request(harness.server).post('/api/auth/refresh').set('Cookie', `refresh=${refreshToken}`).send({}),
      request(harness.server).post('/api/auth/refresh').set('Cookie', `refresh=${refreshToken}`).send({}),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 401]);
  });
});
