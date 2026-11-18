import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';

import { AppError } from '../../common/errors/app-error';
import {
  PAGE_SIZE,
  buildPage,
  pageQuery,
} from '../../common/pagination/pagination';
import { Notification, NotificationDocument } from '../../database/schemas/notification.schema';
import { MarkAllReadResponse, NotificationQueryDto } from './dto/notifications.dto';
import { NotificationPage, NotificationView, toNotificationView } from './notification.view';

/** GEN-01 read side. NotificationWriter (P1) owns the write side and is untouched. */
@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly notifications: Model<Notification>,
  ) {}

  async list(userId: Types.ObjectId, query: NotificationQueryDto): Promise<NotificationPage> {
    const { page, limit, skip } = pageQuery(query);
    const filter: FilterQuery<Notification> = { userId };
    if (query.unread === true) filter.readAt = { $exists: false };

    const [rows, total, unreadCount] = await Promise.all([
      this.notifications.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
      this.notifications.countDocuments(filter).exec(),
      this.unreadCount(userId),
    ]);

    const envelope = buildPage(rows as unknown as NotificationDocument[], total, page);
    return {
      data: envelope.data.map(toNotificationView),
      meta: { ...envelope.meta, unreadCount },
    };
  }

  async markRead(userId: Types.ObjectId, id: Types.ObjectId): Promise<NotificationView> {
    const row = await this.notifications.findOne({ _id: id, userId }).exec();
    if (!row) throw new AppError('NOT_FOUND', 'Notification not found.');
    if (!row.readAt) {
      row.readAt = new Date();
      await row.save();
    }
    return toNotificationView(row);
  }

  async markAllRead(userId: Types.ObjectId): Promise<MarkAllReadResponse> {
    const result = await this.notifications
      .updateMany({ userId, readAt: { $exists: false } }, { $set: { readAt: new Date() } })
      .exec();
    return { updated: result.modifiedCount, unreadCount: 0 };
  }

  unreadCount(userId: Types.ObjectId): Promise<number> {
    return this.notifications.countDocuments({ userId, readAt: { $exists: false } }).exec();
  }

  static readonly pageSize = PAGE_SIZE;
}
