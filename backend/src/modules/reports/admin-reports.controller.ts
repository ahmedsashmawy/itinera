import { Body, Controller, Delete, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AuthContext, CurrentAuth, Roles } from '../../common/auth/auth.decorators';
import { ParseEnumParamPipe } from '../../common/validation/parse-enum.pipe';
import { ParseObjectIdPipe } from '../../common/validation/parse-object-id.pipe';
import { parseObjectId } from '../../common/validation/object-id';
import {
  ContentActionView,
  ReportView,
  ReportsQueryDto,
  ResolveReportDto,
} from './dto/reports.dto';
import { REPORT_TARGET_TYPES, ReportTargetType } from './report.types';
import { ReportsService } from './reports.service';

/** Moderation (P2, GEN-09 read side and GEN-10). Admin-only via @Roles('admin'). */
@ApiTags('Reports')
@ApiCookieAuth('access')
@Roles('admin')
@Controller('admin')
export class AdminReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('reports')
  @ApiOperation({
    summary: 'GEN-09, GEN-10 - List reports (the open queue by default)',
    description:
      'One page, newest first. `?status=` opens a resolved queue; `?targetType=` narrows to one kind of content. Each row carries the reporter and a short target preview.',
  })
  @ApiOkResponse({
    description: 'One page of reports plus meta.',
    schema: {
      example: {
        data: [
          {
            _id: '674a1f0e8b3c2a0012ab34cf',
            targetType: 'post',
            targetId: '674a1f0e8b3c2a0012ab34ce',
            reason: 'Spam: an unrelated affiliate link.',
            status: 'open',
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  list(@Query() query: ReportsQueryDto) {
    return this.reports.list(query);
  }

  @Patch('reports/:id')
  @ApiOperation({
    summary: 'GEN-10 - Dismiss, hide or delete the reported content',
    description:
      '`action` is dismiss (report closed, content kept), hide (`isHidden` set) or delete (item removed, hotel rating and post counters recalculated). Repeating the same decision is idempotent; a different one on a closed report is 409 VERSION_CONFLICT.',
  })
  @ApiOkResponse({
    type: ReportView,
    schema: {
      example: {
        _id: '674a1f0e8b3c2a0012ab34cf',
        targetType: 'post',
        targetId: '674a1f0e8b3c2a0012ab34ce',
        reason: 'Spam',
        status: 'hidden',
        resolvedBy: '674a1f0e8b3c2a0012ab34c0',
        resolvedAt: '2026-11-18T10:00:00.000Z',
        createdAt: '2026-11-18T09:30:00.000Z',
      },
    },
  })
  resolve(
    @CurrentAuth() admin: AuthContext,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ResolveReportDto,
  ): Promise<ReportView> {
    return this.reports.resolve(admin, parseObjectId(id), dto);
  }

  @Patch('content/:type/:id/hide')
  @ApiOperation({
    summary: 'GEN-10 - Hide any post, comment, review or itinerary directly',
    description:
      'Sets `isHidden` on the named item without a report. Hiding a review recalculates the parent hotel rating aggregates. Hidden content is visible only to its author and admins (P7/P8 reads). Writes the `content_hidden` audit row (GEN-07).',
  })
  @ApiOkResponse({
    type: ContentActionView,
    schema: { example: { _id: '674a1f0e8b3c2a0012ab34ce', type: 'review', isHidden: true } },
  })
  hideContent(
    @CurrentAuth() admin: AuthContext,
    @Param('type', new ParseEnumParamPipe(REPORT_TARGET_TYPES, 'type')) type: ReportTargetType,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<ContentActionView> {
    return this.reports.hideContent(admin, type, parseObjectId(id));
  }

  @Delete('content/:type/:id')
  @ApiOperation({
    summary: 'GEN-10 - Delete any post, comment, review or itinerary directly',
    description:
      'Removes the named item and writes the `content_deleted` audit row. A deleted review recalculates the hotel rating; a deleted comment lowers the post commentCount and score. Cascades remain P7/P8 rules.',
  })
  @ApiOkResponse({
    type: ContentActionView,
    schema: { example: { _id: '674a1f0e8b3c2a0012ab34ce', type: 'comment', deleted: true } },
  })
  deleteContent(
    @CurrentAuth() admin: AuthContext,
    @Param('type', new ParseEnumParamPipe(REPORT_TARGET_TYPES, 'type')) type: ReportTargetType,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<ContentActionView> {
    return this.reports.deleteContent(admin, type, parseObjectId(id));
  }
}
