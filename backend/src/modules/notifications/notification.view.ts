import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { Paginated } from '../../common/pagination/pagination';
import {
  NotificationDocument,
  NotificationEmailStatus,
  NotificationType,
} from '../../database/schemas/notification.schema';

/** The row `GET /api/notifications` returns (data-model.md 26, GEN-01). */
export class NotificationView {
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34cd' }) _id: string;
  @ApiProperty({
    enum: [
      'booking_confirmed',
      'booking_cancelled',
      'refund_issued',
      'schedule_changed',
      'account_suspended',
      'provider_deactivated',
    ],
  })
  type: NotificationType;
  @ApiProperty({
    example: { reference: 'TB7QK2', bookingType: 'flight', status: 'confirmed' },
    description: 'Exactly the payload keys modules.md 8 allows; no free-form keys.',
  })
  payload: Record<string, unknown>;
  @ApiPropertyOptional({ description: 'Absent until the notification is read.' }) readAt?: string;
  @ApiProperty({ description: 'Whether the GEN-01-B email for this row left the outbox.' })
  emailStatus: NotificationEmailStatus;
  @ApiProperty() createdAt: string;
}

/** `{ data, meta }` plus the `unreadCount` counter api-conventions.md 5 requires. */
export interface NotificationPage extends Paginated<NotificationView> {
  meta: Paginated<NotificationView>['meta'] & { unreadCount: number };
}

export function toNotificationView(row: NotificationDocument): NotificationView {
  return {
    _id: row._id.toString(),
    type: row.type,
    payload: (row.payload ?? {}) as Record<string, unknown>,
    ...(row.readAt ? { readAt: row.readAt.toISOString() } : {}),
    emailStatus: row.emailStatus,
    createdAt: row.createdAt.toISOString(),
  };
}
