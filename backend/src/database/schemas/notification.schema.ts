import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'booking_confirmed',
  'booking_cancelled',
  'refund_issued',
  'schedule_changed',
  'account_suspended',
  'provider_deactivated',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_EMAIL_STATUSES = ['pending', 'sent', 'failed', 'skipped'] as const;
export type NotificationEmailStatus = (typeof NOTIFICATION_EMAIL_STATUSES)[number];

export const NOTIFICATION_PAYLOAD_KEYS = [
  'reference',
  'bookingType',
  'bookingId',
  'status',
  'amountMinor',
  'effectiveDate',
  'currency',
] as const;

export interface NotificationPayload {
  reference?: string;
  bookingType?: 'flight' | 'hotel';
  bookingId?: string;
  status?: string;
  amountMinor?: number;
  effectiveDate?: string;
  currency?: string;
}

/**
 * notifications - docs/design/data-model.md section 26 and docs/design/modules.md 8.
 * The six types and seven payload keys are fixed; an eighth is a change to that file.
 */
@Schema({ collection: 'notifications' })
export class Notification {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId: Types.ObjectId;

  @Prop({ required: true, enum: NOTIFICATION_TYPES })
  type: NotificationType;

  @Prop({ required: true, type: Object })
  payload: NotificationPayload;

  @Prop({ type: Date })
  readAt?: Date;

  @Prop({ required: true, enum: NOTIFICATION_EMAIL_STATUSES, default: 'pending' })
  emailStatus: NotificationEmailStatus;

  @Prop({ required: true, type: Date })
  createdAt: Date;
}

export type NotificationDocument = HydratedDocument<Notification>;

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ userId: 1, readAt: 1, createdAt: 1 });
NotificationSchema.index({ emailStatus: 1, createdAt: 1 });
