import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';

import { JobLeaseService } from '../../common/leases/job-lease.service';
import { Env } from '../../config/env';
import { Notification } from '../../database/schemas/notification.schema';
import { MailService } from '../mail/mail.service';
import { renderNotificationEmail } from './notification-email';
import { NotificationWriter } from './notification-writer.service';

export interface MailDrainResult {
  sent: number;
  failed: number;
  skipped: number;
}

const RETRY_WINDOW_MS = 60 * 60 * 1000;
const MAIL_JOB_LEASE_MS = 4 * 60 * 1000;

interface Recipient {
  name?: string;
  email?: string;
  status?: string;
}

/**
 * The GEN-01-B email channel behind NotificationWriter (whose interface never changes).
 * Pending rows are drained every 5 minutes under the shared lease. A send failure never
 * fails the request that queued the row; it flips emailStatus to failed and is retried
 * for an hour. A missing or deactivated recipient is skipped and never retried.
 */
@Injectable()
export class NotificationEmailDispatcher implements OnModuleInit {
  private readonly logger = new Logger(NotificationEmailDispatcher.name);
  private immediateRun: Promise<void> | null = null;

  constructor(
    @InjectModel(Notification.name) private readonly notifications: Model<Notification>,
    @InjectConnection() private readonly connection: Connection,
    private readonly mail: MailService,
    private readonly leases: JobLeaseService,
    private readonly config: ConfigService<Env>,
    private readonly writer: NotificationWriter,
  ) {}

  onModuleInit(): void {
    this.writer.registerHook(() => {
      if (this.immediateRun) return;
      this.immediateRun = this.drain()
        .then(() => undefined)
        .catch((error: unknown) => {
          this.logger.warn(
            `Notification immediate mail failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        })
        .finally(() => {
          this.immediateRun = null;
        });
    });
  }

  @Cron(CronExpression.EVERY_5_MINUTES, { name: 'notification-mail' })
  async scheduled(): Promise<void> {
    if (!this.config.get<boolean>('ENABLE_SCHEDULER')) return;
    try {
      await this.leases.runIfAcquired('notification-mail', MAIL_JOB_LEASE_MS, async () => {
        await this.drain();
      });
    } catch (error) {
      this.logger.warn(`Notification mail run failed: ${(error as Error).message}`);
    }
  }

  /** Public so e2e can run one pass with the scheduler off and assert the outbox state. */
  async drain(limit = 50): Promise<MailDrainResult> {
    const since = new Date(Date.now() - RETRY_WINDOW_MS);
    const platformCurrency = (this.config.get<string>('PLATFORM_CURRENCY') ?? 'USD').toUpperCase();
    const rows = await this.notifications
      .find({
        $or: [{ emailStatus: 'pending' }, { emailStatus: 'failed', createdAt: { $gte: since } }],
      })
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean()
      .exec();

    const result: MailDrainResult = { sent: 0, failed: 0, skipped: 0 };
    const recipients = await this.recipients(rows.map((row) => row.userId));

    for (const row of rows) {
      const recipient = recipients.get(String(row.userId));
      if (!recipient?.email || recipient.status === 'deactivated') {
        await this.mark(row._id, 'skipped');
        result.skipped += 1;
        continue;
      }
      const body = renderNotificationEmail(
        row.type,
        row.payload ?? {},
        recipient.name ?? 'there',
        platformCurrency,
      );
      try {
        await this.mail.send({ to: recipient.email, ...body });
        await this.mark(row._id, 'sent');
        result.sent += 1;
      } catch (error) {
        await this.mark(row._id, 'failed');
        result.failed += 1;
        this.logger.warn(
          `Notification mail ${row._id.toString()} failed: ${(error as Error).message}`,
        );
      }
    }
    return result;
  }

  private async mark(id: Types.ObjectId, emailStatus: 'sent' | 'failed' | 'skipped'): Promise<void> {
    await this.notifications.updateOne({ _id: id }, { $set: { emailStatus } }).exec();
  }

  /** One users.find({_id: {$in: ...}}) per drain instead of a lookup per row. */
  private async recipients(userIds: Types.ObjectId[]): Promise<Map<string, Recipient>> {
    const ids = [...new Set(userIds.map((id) => id.toString()))].map(
      (id) => new Types.ObjectId(id),
    );
    if (ids.length === 0) return new Map<string, Recipient>();
    const users = await this.connection
      .collection('users')
      .find<Recipient & { _id: Types.ObjectId }>(
        { _id: { $in: ids } },
        { projection: { name: 1, email: 1, status: 1 } },
      )
      .toArray();
    return new Map(
      users.map((user) => [
        String(user._id),
        { name: user.name, email: user.email, status: user.status },
      ]),
    );
  }
}
