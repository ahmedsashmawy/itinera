import { ClientSession, Model, Types } from 'mongoose';
import { AuditWriter } from '../../src/modules/audit/audit-writer.service';
import { NotificationWriter } from '../../src/modules/notifications/notification-writer.service';
import { AuditLogDocument } from '../../src/database/schemas/audit-log.schema';
import { NotificationDocument } from '../../src/database/schemas/notification.schema';

describe('NotificationWriter & AuditWriter', () => {
  const actorId = new Types.ObjectId().toHexString();
  const targetId = new Types.ObjectId().toHexString();

  it('writes notifications and forwards optional session to Mongoose', async () => {
    const create = jest.fn().mockResolvedValue([]);
    const model = { create } as unknown as Model<NotificationDocument>;
    const writer = new NotificationWriter(model);
    const session = { id: 'mock-session' } as unknown as ClientSession;

    await writer.notify(
      actorId,
      'booking_confirmed',
      { reference: 'FLY-123', bookingType: 'flight' },
      { session },
    );

    expect(create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          type: 'booking_confirmed',
          payload: { reference: 'FLY-123', bookingType: 'flight' },
          emailStatus: 'pending',
        }),
      ],
      { session },
    );
  });

  it('rejects unknown notification types or extra payload keys', async () => {
    const model = { create: jest.fn() } as unknown as Model<NotificationDocument>;
    const writer = new NotificationWriter(model);

    await expect(
      writer.notify(actorId, 'invented_type' as never, {}),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });

    await expect(
      writer.notify(actorId, 'refund_issued', { extraKey: 'bad' } as never),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ field: 'payload.extraKey', issue: 'is not a notification payload key' }],
    });
  });

  it('tryNotify logs a failed write with the type and booking instead of throwing', async () => {
    const model = {
      create: jest.fn().mockRejectedValue(new Error('primary stepped down')),
    } as unknown as Model<NotificationDocument>;
    const writer = new NotificationWriter(model);
    const warn = jest
      .spyOn((writer as unknown as { logger: { warn: (message: string) => void } }).logger, 'warn')
      .mockImplementation(() => undefined);

    await expect(
      writer.tryNotify(actorId, 'schedule_changed', { bookingType: 'flight', bookingId: 'b-1' }),
    ).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/schedule_changed notification .*booking b-1.*primary stepped down/),
    );
  });

  it('writes audit entries with flat metadata, optional session, and rejects secrets', async () => {
    const create = jest.fn().mockResolvedValue([]);
    const model = { create } as unknown as Model<AuditLogDocument>;
    const writer = new AuditWriter(model);
    const session = { id: 'mock-session' } as unknown as ClientSession;

    await writer.record(actorId, 'admin_password_reset', 'user', targetId, { reason: 'support' }, { session });
    expect(create).toHaveBeenCalledWith(
      [expect.objectContaining({ action: 'admin_password_reset', targetType: 'user', metadata: { reason: 'support' } })],
      { session },
    );

    await expect(
      writer.record(actorId, 'admin_password_reset', 'user', targetId, { temporaryPassword: 'abc' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });

    await expect(
      writer.record(actorId, 'report_decided', 'report', targetId, { nested: { bad: true } } as never),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });
});
