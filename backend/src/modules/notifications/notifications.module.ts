import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Notification,
  NotificationSchema,
} from '../../database/schemas/notification.schema';
import { NotificationWriter } from './notification-writer.service';

/**
 * P1 owns the writer primitive; P2 owns the notification endpoints
 * (GET /api/notifications and the read routes in docs/api/endpoints.csv).
 */
@Module({
  imports: [MongooseModule.forFeature([{ name: Notification.name, schema: NotificationSchema }])],
  providers: [NotificationWriter],
  exports: [NotificationWriter],
})
export class NotificationsModule {}