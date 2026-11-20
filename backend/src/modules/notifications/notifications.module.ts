import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Notification,
  NotificationSchema,
} from '../../database/schemas/notification.schema';
import { NotificationEmailDispatcher } from './notification-email.dispatcher';
import { NotificationWriter } from './notification-writer.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

/**
 * P1 owns the writer primitive; P2 owns the read endpoints (GET /api/notifications and
 * the two read markers) and the GEN-01-B email dispatcher on this same module.
 */
@Module({
  imports: [MongooseModule.forFeature([{ name: Notification.name, schema: NotificationSchema }])],
  controllers: [NotificationsController],
  providers: [NotificationWriter, NotificationsService, NotificationEmailDispatcher],
  exports: [NotificationWriter],
})
export class NotificationsModule {}