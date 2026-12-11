import { Types } from 'mongoose';

import {
  Agent,
  Harness,
  createAdmin,
  createHarness,
  newAgent,
  registerUser,
  resetDatabase,
} from './harness';

describe('Admin accounts (P2: ACC-13, ACC-14, ACC-15, ACC-16)', () => {
  let harness: Harness;
  let admin: Agent;
  let user: Awaited<ReturnType<typeof registerUser>>;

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
  });

  it('ACC-14 lists accounts with the shared envelope and filters', async () => {
    const res = await admin.get('/api/admin/accounts?search=' + encodeURIComponent(user.email)).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ email: user.email, role: 'user', status: 'active' });
    expect(res.body.meta).toMatchObject({ page: 1, limit: 10, total: 1, totalPages: 1 });
    expect(res.body.data[0].passwordHash).toBeUndefined();

    const roleFilter = await admin.get('/api/admin/accounts?role=admin').expect(200);
    expect(roleFilter.body.data.every((row: { role: string }) => row.role === 'admin')).toBe(true);
  });

  it('ACC-16 suspension kills sessions immediately but leaves content and bookings intact', async () => {
    // A booking and a post belonging to the user must survive the suspension.
    const bookingId = new Types.ObjectId();
    await harness.connection.collection('hotel_bookings').insertOne({
      _id: bookingId,
      userId: new Types.ObjectId(user.id),
      reference: 'SUSP1',
      hotelId: new Types.ObjectId(),
      status: 'confirmed',
      totalMinor: 10000,
      createdAt: new Date(),
    });
    const postId = new Types.ObjectId();
    await harness.connection.collection('posts').insertOne({
      _id: postId,
      authorId: new Types.ObjectId(user.id),
      title: 'Still visible',
      status: 'published',
      isHidden: false,
      likeCount: 0,
      commentCount: 0,
      score: 0,
      createdAt: new Date(),
    });

    await admin.patch(`/api/admin/accounts/${user.id}/suspend`).expect(200);

    // The access cookie dies with the session (PLAN.md 8.6).
    await user.agent.get('/api/auth/me').expect(401);
    const login = await newAgent(harness).post('/api/auth/login').send({
      email: user.email,
      password: user.password,
    });
    expect(login.status).toBe(403);
    expect(login.body.error).toBe('ACCOUNT_SUSPENDED');

    const booking = await harness.connection
      .collection('hotel_bookings')
      .findOne({ _id: bookingId });
    expect(booking?.status).toBe('confirmed');
    const post = await harness.connection.collection('posts').findOne({ _id: postId });
    expect(post?.isHidden).toBe(false);

    // Reactivation restores active; the previous session stays revoked.
    const reactivated = await admin.patch(`/api/admin/accounts/${user.id}/reactivate`).expect(200);
    expect(reactivated.body.status).toBe('active');
    // GEN-07: reactivation is auditable like suspension.
    const reactivationAudit = await harness.connection
      .collection('audit_logs')
      .findOne({ action: 'account_reactivated', targetId: new Types.ObjectId(user.id) });
    expect(reactivationAudit).toMatchObject({ targetType: 'user', metadata: { previousStatus: 'suspended' } });
    const loginAgain = await newAgent(harness)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password });
    expect(loginAgain.status).toBe(200);
  });

  it('ACC-12 deactivated accounts cannot be reactivated through the admin route', async () => {
    await harness.connection
      .collection('users')
      .updateOne({ _id: new Types.ObjectId(user.id) }, { $set: { status: 'deactivated' } });

    const res = await admin.patch(`/api/admin/accounts/${user.id}/reactivate`).expect(409);
    expect(res.body.error).toBe('VERSION_CONFLICT');
    expect(res.body.details).toEqual([{ currentStatus: 'deactivated' }]);

    const still = await harness.connection.collection('users').findOne({ _id: new Types.ObjectId(user.id) });
    expect(still?.status).toBe('deactivated');
  });

  it('ACC-13 creates a moderator for an existing provider with an admin-set temp password', async () => {
    const airlineId = new Types.ObjectId();
    await harness.connection.collection('airlines').insertOne({
      _id: airlineId,
      name: 'Nile Air',
      code: 'NILE',
      isActive: true,
    });

    const res = await admin
      .post('/api/admin/moderators')
      .send({
        name: 'Nile Moderator',
        email: 'moderator.nile@example.com',
        password: 'Moderator1',
        providerType: 'airline',
        providerId: airlineId.toString(),
      })
      .expect(201);
    expect(res.body).toMatchObject({
      role: 'moderator',
      status: 'active',
      providerType: 'airline',
      providerId: airlineId.toString(),
    });

    const stored = await harness.connection
      .collection('users')
      .findOne({ email: 'moderator.nile@example.com' });
    expect(stored?.mustChangePassword).toBe(true);

    const login = await newAgent(harness)
      .post('/api/auth/login')
      .send({ email: 'moderator.nile@example.com', password: 'Moderator1' });
    expect(login.status).toBe(200);
    const guarded = await newAgent(harness).get('/api/admin/accounts');
    expect(guarded.status).toBe(401);
  });

  it('ACC-13 returns 404 when the provider does not exist', async () => {
    const res = await admin
      .post('/api/admin/moderators')
      .send({
        name: 'Orphan',
        email: 'orphan@example.com',
        password: 'Moderator1',
        providerType: 'hotel',
        providerId: new Types.ObjectId().toString(),
      })
      .expect(404);
    expect(res.body.error).toBe('NOT_FOUND');
  });

  it('admin-only routes reject an ordinary user', async () => {
    const res = await user.agent.get('/api/admin/accounts');
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('FORBIDDEN');
  });
});
