import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Types } from 'mongoose';

import { AuthContext } from '../../src/common/auth/auth.decorators';
import { NotificationEmailDispatcher } from '../../src/modules/notifications/notification-email.dispatcher';
import { NotificationWriter } from '../../src/modules/notifications/notification-writer.service';
import { MailService } from '../../src/modules/mail/mail.service';
import { Harness, createHarness, registerUser, resetDatabase } from './harness';

describe('Notifications (P2: GEN-01, GEN-01-B)', () => {
  let harness: Harness;
  let user: Awaited<ReturnType<typeof registerUser>>;
  const outbox = join(process.cwd(), 'tmp', 'outbox');

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    user = await registerUser(harness);
  });

  it('reports meta.unreadCount, filters with ?unread=true and marks one then all as read', async () => {
    const writer = harness.app.get(NotificationWriter);
    const actor = { userId: user.id } as AuthContext;
    await writer.notify(actor.userId, 'booking_confirmed', { reference: 'A' });
    await writer.notify(actor.userId, 'booking_cancelled', { reference: 'B' });

    const first = await user.agent.get('/api/notifications').expect(200);
    expect(first.body.meta).toMatchObject({ page: 1, limit: 10, total: 2, totalPages: 1, unreadCount: 2 });
    expect(first.body.meta.unread).toBeUndefined();

    await user.agent.patch(`/api/notifications/${first.body.data[0]._id}/read`).expect(200);
    const afterOne = await user.agent.get('/api/notifications').expect(200);
    expect(afterOne.body.meta.unreadCount).toBe(1);

    const unreadOnly = await user.agent.get('/api/notifications?unread=true').expect(200);
    expect(unreadOnly.body.data).toHaveLength(1);
    expect(unreadOnly.body.meta.unreadCount).toBe(1);

    const all = await user.agent.patch('/api/notifications/read-all').expect(200);
    expect(all.body).toEqual({ updated: 1, unreadCount: 0 });
    const afterAll = await user.agent.get('/api/notifications').expect(200);
    expect(afterAll.body.meta.unreadCount).toBe(0);
  });

  it('keeps another user\'s notification private (404)', async () => {
    const other = await registerUser(harness);
    const writer = harness.app.get(NotificationWriter);
    await writer.notify(other.id, 'refund_issued', { reference: 'OTHER' });

    const mine = await user.agent.get('/api/notifications').expect(200);
    expect(mine.body.data).toHaveLength(0);
    const id = (await harness.connection.collection('notifications').findOne({ userId: new Types.ObjectId(other.id) }))?._id;
    await user.agent.patch(`/api/notifications/${id}/read`).expect(404);
  });

  it('drains the file outbox, retries a failed send and skips deactivated users', async () => {
    if (existsSync(outbox)) rmSync(outbox, { recursive: true, force: true });
    const writer = harness.app.get(NotificationWriter);
    const dispatcher = harness.app.get(NotificationEmailDispatcher);
    const mail = harness.app.get(MailService);

    await writer.notify(user.id, 'booking_confirmed', { reference: 'MAIL1' });

    // A failed send never touches the queuing request: the row becomes `failed`.
    const failingSend = jest.spyOn(mail, 'send').mockRejectedValueOnce(new Error('SMTP down'));
    const failed = await dispatcher.drain();
    expect(failed.failed).toBe(1);
    expect((await harness.connection.collection('notifications').findOne({}))?.emailStatus).toBe('failed');
    failingSend.mockRestore();

    // The next run retries and succeeds through the file outbox.
    const succeeded = await dispatcher.drain();
    expect(succeeded.sent).toBe(1);
    expect((await harness.connection.collection('notifications').findOne({}))?.emailStatus).toBe('sent');
    expect(existsSync(outbox)).toBe(true);
    expect(readdirSync(outbox).length).toBeGreaterThan(0);

    // A deactivated recipient is skipped permanently.
    await writer.notify(user.id, 'account_suspended', { status: 'suspended' });
    await harness.connection
      .collection('users')
      .updateOne({ _id: new Types.ObjectId(user.id) }, { $set: { status: 'deactivated' } });
    const skipped = await dispatcher.drain();
    expect(skipped.skipped).toBe(1);
    const rows = await harness.connection.collection('notifications').find({}).toArray();
    expect(rows.find((row) => row.type === 'account_suspended')?.emailStatus).toBe('skipped');
  });
});
