import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Roles } from '../../common/auth/auth.decorators';
import { AuditService } from './audit.service';
import { AuditLogQueryDto } from './dto/audit.dto';

/**
 * GET /api/admin/audit-logs (P2, GEN-07). develop's RolesGuard only checks @Roles(...)
 * metadata and has no /api/admin/* URL fallback, so the decorator is required: without
 * it any authenticated user could read the audit log.
 */
@ApiTags('Audit')
@ApiCookieAuth('access')
@Roles('admin')
@Controller('admin/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'GEN-07 - Read the admin audit log',
    description:
      'Append-only rows for suspensions, content deletions, provider deactivation, moderator creation, admin password resets and report decisions. Filter by actorId, action, targetType and an ISO-8601 from/to range; newest first, page size 10.',
  })
  @ApiOkResponse({
    description: 'One page of audit rows plus meta.',
    schema: {
      example: {
        data: [
          {
            _id: '674a1f0e8b3c2a0012ab34cd',
            actorId: '674a1f0e8b3c2a0012ab34ce',
            action: 'account_suspended',
            targetType: 'user',
            targetId: '674a1f0e8b3c2a0012ab34cf',
            metadata: { previousStatus: 'active', role: 'user' },
            createdAt: '2026-11-18T10:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  list(@Query() query: AuditLogQueryDto) {
    return this.audit.list(query);
  }
}
