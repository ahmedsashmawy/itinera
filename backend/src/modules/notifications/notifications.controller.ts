import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AuthContext, CurrentAuth } from '../../common/auth/auth.decorators';
import { ParseObjectIdPipe } from '../../common/validation/parse-object-id.pipe';
import { parseObjectId } from '../../common/validation/object-id';
import { MarkAllReadResponse, NotificationQueryDto } from './dto/notifications.dto';
import { NotificationView } from './notification.view';
import { NotificationsService } from './notifications.service';

/**
 * Notifications (P2, GEN-01). Owner-only: the session's user id is the filter, so no
 * route lets a client name somebody else's inbox. `read-all` is declared before
 * `:id/read` (api-conventions.md 12).
 */
@ApiTags('Notifications')
@ApiCookieAuth('access')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'GEN-01 - List my notifications, newest first (page size 10)',
    description:
      'Returns `{ data, meta }`; `meta.unreadCount` is the unread counter GEN-01 requires. `?unread=true` returns only unread rows. An empty inbox is `data: []` with `meta`, never a 404.',
  })
  @ApiOkResponse({
    description: 'My notifications plus the unread counter in `meta.unreadCount`.',
    schema: {
      example: {
        data: [
          {
            _id: '674a1f0e8b3c2a0012ab34cd',
            type: 'booking_confirmed',
            payload: { reference: 'TB7QK2', bookingType: 'flight', status: 'confirmed' },
            emailStatus: 'sent',
            createdAt: '2026-11-18T10:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1, unreadCount: 1 },
      },
    },
  })
  list(@CurrentAuth() auth: AuthContext, @Query() query: NotificationQueryDto) {
    return this.notifications.list(parseObjectId(auth.userId), query);
  }

  @Patch('read-all')
  @ApiOperation({
    summary: 'GEN-01 - Mark every notification of mine as read',
    description: 'Idempotent: a second call updates nothing and answers `{ updated: 0, unreadCount: 0 }`.',
  })
  @ApiOkResponse({ type: MarkAllReadResponse, schema: { example: { updated: 3, unreadCount: 0 } } })
  markAllRead(@CurrentAuth() auth: AuthContext): Promise<MarkAllReadResponse> {
    return this.notifications.markAllRead(parseObjectId(auth.userId));
  }

  @Patch(':id/read')
  @ApiOperation({
    summary: 'GEN-01 - Mark one notification as read',
    description:
      "Sets `readAt` on the caller's notification. Another user's id is 404; an already-read row returns unchanged.",
  })
  @ApiOkResponse({
    type: NotificationView,
    schema: {
      example: {
        _id: '674a1f0e8b3c2a0012ab34cd',
        type: 'booking_confirmed',
        payload: { reference: 'TB7QK2', bookingType: 'flight', status: 'confirmed' },
        readAt: '2026-11-18T11:00:00.000Z',
        emailStatus: 'sent',
        createdAt: '2026-11-18T10:00:00.000Z',
      },
    },
  })
  markRead(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<NotificationView> {
    return this.notifications.markRead(parseObjectId(auth.userId), parseObjectId(id));
  }
}
