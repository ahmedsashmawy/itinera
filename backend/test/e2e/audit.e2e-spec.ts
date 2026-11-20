import { Types } from 'mongoose';

import { Agent, Harness, createAdmin, createHarness, registerUser, resetDatabase } from './harness';

describe('Audit log (P2: GEN-07)', () => {
  let harness: Harness;
  let admin: Agent;
  let user: Awaited<ReturnType<typeof registerUser>>;
  const adminId = new Types.ObjectId();

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    admin = await createAdmin(harness);
    user = await registerUser(harness);
    await harness.connection.collection('audit_logs').insertOne({
      _id: new Types.ObjectId(),
      actorId: adminId,
      action: 'account_suspended',
      targetType: 'user',
      targetId: new Types.ObjectId(),
      metadata: { previousStatus: 'active', role: 'user' },
      createdAt: new Date(),
    });
  });

  it('requires the admin role (the RolesGuard has no /api/admin URL fallback)', async () => {
    const denied = await user.agent.get('/api/admin/audit-logs');
    expect(denied.status).toBe(403);
    expect(denied.body.error).toBe('FORBIDDEN');

    const allowed = await admin.get('/api/admin/audit-logs').expect(200);
    expect(allowed.body.data).toHaveLength(1);
    expect(allowed.body.data[0]).toMatchObject({ action: 'account_suspended' });
  });

  it('filters by actorId, action and targetType with ObjectId typed filters', async () => {
    const byActor = await admin.get(`/api/admin/audit-logs?actorId=${adminId.toString()}`).expect(200);
    expect(byActor.body.data).toHaveLength(1);

    const byAction = await admin.get('/api/admin/audit-logs?action=content_deleted').expect(200);
    expect(byAction.body.data).toHaveLength(0);

    const byTarget = await admin.get('/api/admin/audit-logs?targetType=user').expect(200);
    expect(byTarget.body.data).toHaveLength(1);

    const invalid = await admin.get('/api/admin/audit-logs?action=invented');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe('VALIDATION_FAILED');
  });
});
