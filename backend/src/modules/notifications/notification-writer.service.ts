import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { AppError } from '../../common/errors/app-error';
import { parseObjectId } from '../../common/validation/object-id';
import {
  NOTIFICATION_PAYLOAD_KEYS,
  NOTIFICATION_TYPES,
  Notification,
  NotificationDocument,
  NotificationPayload,
  NotificationType,
} from '../../database/schemas/notification.schema';

const ALLOWED_PAYLOAD_KEYS: ReadonlySet<string> = new Set(NOTIFICATION_PAYLOAD_KEYS);

export interface WriterOptions {
  session?: ClientSession;
}

/**
 * docs/design/modules.md 8: `notify(userId, type, payload)`.
 * Writes the in-app row and queues its email by leaving emailStatus pending;
 * the mail channel (P2) drains pending rows. Six types, six payload keys, no
 * seventh of either. Accepts an optional Mongo session for transactional paths.
 */
@Injectable()
export class NotificationWriter {
  private readonly logger = new Logger(NotificationWriter.name);
  private onWritten?: () => void;

  constructor(
    @InjectModel(Notification.name) private readonly notifications: Model<NotificationDocument>,
  ) {}

  registerHook(hook: () => void): void {
    this.onWritten = hook;
  }

  /**
   * For a notification sent after the main action has already committed: a
   * failure must not undo or fail that action, but it must not vanish either,
   * so it is logged with the user, type and booking instead of swallowed.
   */
  async tryNotify(
    userId: Types.ObjectId | string,
    type: NotificationType,
    payload: NotificationPayload,
  ): Promise<void> {
    try {
      await this.notify(userId, type, payload);
    } catch (error) {
      this.logger.warn(
        `Could not record a ${type} notification for user ${String(userId)}` +
          `${payload.bookingId ? ` (booking ${payload.bookingId})` : ''}: ${
            error instanceof Error ? error.message : String(error)
          }`,
      );
    }
  }

  async notify(
    userId: Types.ObjectId | string,
    type: NotificationType,
    payload: NotificationPayload,
    options?: WriterOptions,
  ): Promise<void> {
    if (!NOTIFICATION_TYPES.includes(type)) {
      throw new AppError('VALIDATION_FAILED', 'Unknown notification type.', [
        { field: 'type', issue: `must be one of ${NOTIFICATION_TYPES.join(', ')}` },
      ]);
    }

    const keys = Object.keys(payload ?? {});
    const unknown = keys.filter((key) => !ALLOWED_PAYLOAD_KEYS.has(key));
    if (unknown.length > 0) {
      throw new AppError('VALIDATION_FAILED', 'Unknown notification payload key.', [
        ...unknown.map((key) => ({ field: `payload.${key}`, issue: 'is not a notification payload key' })),
      ]);
    }

    const doc = {
      userId: parseObjectId(userId, 'userId'),
      type,
      payload,
      emailStatus: 'pending' as const,
      createdAt: new Date(),
    };

    if (options?.session) {
      await this.notifications.create([doc], { session: options.session });
    } else {
      await this.notifications.create(doc);
      if (process.env.NODE_ENV !== 'test' && this.onWritten) {
        setImmediate(() => {
          try {
            this.onWritten?.();
          } catch {
            // Best-effort non-blocking dispatch; cron remains the retry backstop.
          }
        });
      }
    }
  }
}
