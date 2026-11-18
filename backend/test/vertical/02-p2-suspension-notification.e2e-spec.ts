import { Harness, createAdmin, createHarness, registerUser, resetDatabase } from '../e2e/harness';

/** The P2 vertical flow: an admin suspension ends the session and writes a notification. */
describe('Vertical spec 2 - P2 suspension and notification', () => {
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

  it('takes effect immediately and appears in the owner notification inbox', async () => {
    const admin = await createAdmin(harness);
    const user = await registerUser(harness);

    await admin.patch(`/api/admin/accounts/${user.id}/suspend`).expect(200);
    await user.agent.get('/api/auth/me').expect(401);

    const notifications = await harness.connection
      .collection('notifications')
      .find({ type: 'account_suspended' })
      .toArray();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].userId.toString()).toBe(user.id);

    const audit = await harness.connection.collection('audit_logs').findOne({ action: 'account_suspended' });
    expect(audit).not.toBeNull();
  });
});
