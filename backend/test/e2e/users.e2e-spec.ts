import { Types } from 'mongoose';
import {
  Harness,
  createAdmin,
  createHarness,
  login,
  newAgent,
  registerUser,
  resetDatabase,
} from './harness';

describe('Users and admin reset (ACC-07a, ACC-09, ACC-11, ACC-12)', () => {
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

  it('reads and updates only the caller own profile (ACC-09, ACC-11)', async () => {
    const user = await registerUser(harness);

    const updated = await user.agent
      .patch('/api/users/me')
      .send({ name: 'Nour H.', phone: '+201234567890', preferredCurrency: 'egp' })
      .expect(200);

    expect(updated.body).toMatchObject({
      id: user.id,
      name: 'Nour H.',
      phone: '+201234567890',
      preferredCurrency: 'EGP',
    });

    const me = await user.agent.get('/api/users/me').expect(200);
    expect(me.body.name).toBe('Nour H.');

    const cleared = await user.agent.patch('/api/users/me').send({ phone: null }).expect(200);
    expect(cleared.body.phone).toBeNull();
  });

  it('rejects an unsupported preferred currency with INVALID_CURRENCY', async () => {
    const user = await registerUser(harness);
    const response = await user.agent
      .patch('/api/users/me')
      .send({ preferredCurrency: 'XXX' })
      .expect(400);

    expect(response.body.error).toBe('INVALID_CURRENCY');
    expect(response.body.details[0].field).toBe('preferredCurrency');
  });

  it('lets an admin reset a password, forces the change and revokes the old sessions (ACC-07a)', async () => {
    const user = await registerUser(harness);
    const admin = await createAdmin(harness);

    const forbidden = await user.agent.post(`/api/admin/users/${user.id}/reset-password`).send({}).expect(403);
    expect(forbidden.body.error).toBe('FORBIDDEN');

    const reset = await admin.post(`/api/admin/users/${user.id}/reset-password`).send({}).expect(200);
    expect(reset.body.mustChangePassword).toBe(true);
    expect(reset.body.temporaryPassword).toMatch(/^(?=.*[A-Za-z])(?=.*\d).{12}$/);

    await user.agent.get('/api/users/me').expect(401);

    const forced = await login(harness, user.email, reset.body.temporaryPassword as string);
    expect(forced.body.mustChangePassword).toBe(true);

    const blocked = await forced.agent.get('/api/users/me').expect(403);
    expect(blocked.body.error).toBe('FORBIDDEN');

    await forced.agent.get('/api/auth/me').expect(200);

    await forced.agent
      .patch('/api/auth/change-password')
      .send({ currentPassword: reset.body.temporaryPassword, newPassword: 'FreshPass9' })
      .expect(200);

    await forced.agent.get('/api/users/me').expect(200);
    await newAgent(harness)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'FreshPass9' })
      .expect(200);
  });

  it('refuses an admin password reset and unknown targets', async () => {
    const admin = await createAdmin(harness);
    const adminRow = await harness.connection.collection('users').findOne({ email: 'admin@travel.local' });

    await admin
      .post(`/api/admin/users/${String(adminRow?._id)}/reset-password`)
      .send({})
      .expect(403);

    const missing = await admin
      .post(`/api/admin/users/${new Types.ObjectId().toHexString()}/reset-password`)
      .send({})
      .expect(404);
    expect(missing.body.error).toBe('NOT_FOUND');

    const user = await registerUser(harness);
    await user.agent.delete('/api/users/me').expect(200);
    const deactivatedReset = await admin
      .post(`/api/admin/users/${user.id}/reset-password`)
      .send({})
      .expect(403);
    expect(deactivatedReset.body.error).toBe('FORBIDDEN');

    const adminSelfDeactivate = await admin.delete('/api/users/me').expect(403);
    expect(adminSelfDeactivate.body.error).toBe('FORBIDDEN');
  });

  it('refuses deactivation while an upcoming Confirmed booking exists (ACC-12)', async () => {
    const user = await registerUser(harness);
    const userId = new Types.ObjectId(user.id);

    await harness.connection.collection('flight_bookings').insertOne({
      userId,
      status: 'confirmed',
      segments: [{ departureUtc: new Date(Date.now() + 48 * 60 * 60 * 1000) }],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const blocked = await user.agent.delete('/api/users/me').expect(409);
    expect(blocked.body.error).toBe('ACCOUNT_HAS_ACTIVE_BOOKINGS');

    await harness.connection.collection('flight_bookings').deleteMany({ userId });

    await user.agent.delete('/api/users/me').expect(200);

    await user.agent.get('/api/users/me').expect(401);
    await newAgent(harness)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(401);
  });

  it('hides the deactivated user posts and itineraries', async () => {
    const user = await registerUser(harness);
    const userId = new Types.ObjectId(user.id);

    await harness.connection.collection('posts').insertOne({ authorId: userId, title: 'Mine', isHidden: false });
    await harness.connection.collection('itineraries').insertOne({ userId, title: 'Trip', isHidden: false });

    await user.agent.delete('/api/users/me').expect(200);

    const post = await harness.connection.collection('posts').findOne({ authorId: userId });
    const itinerary = await harness.connection.collection('itineraries').findOne({ userId });
    expect(post?.isHidden).toBe(true);
    expect(itinerary?.isHidden).toBe(true);
  });
});
