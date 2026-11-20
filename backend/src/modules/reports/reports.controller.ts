import { Body, Controller, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AuthContext, CurrentAuth } from '../../common/auth/auth.decorators';
import { CreateReportDto, ReportView } from './dto/reports.dto';
import { ReportsService } from './reports.service';

/** Report intake (P2, GEN-09). Any signed-in user; the session guard is the only gate. */
@ApiTags('Reports')
@ApiCookieAuth('access')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  @ApiOperation({
    summary: 'GEN-09 - Report a post, comment, review or itinerary',
    description:
      '`targetType` is one of post, comment, review, itinerary. `reason` is required. One report per user per item; a second attempt is 409 DUPLICATE. A missing target is 404 NOT_FOUND.',
  })
  @ApiCreatedResponse({
    type: ReportView,
    description: 'The open report with a reporter and target preview.',
    schema: {
      example: {
        _id: '674a1f0e8b3c2a0012ab34cf',
        reporter: { _id: '674a1f0e8b3c2a0012ab34cd', name: 'Test Traveller', email: 't@example.com' },
        targetType: 'post',
        targetId: '674a1f0e8b3c2a0012ab34ce',
        target: { _id: '674a1f0e8b3c2a0012ab34ce', type: 'post', exists: true, preview: 'A post' },
        reason: 'Spam',
        status: 'open',
        createdAt: '2026-11-18T09:30:00.000Z',
      },
    },
  })
  create(@CurrentAuth() auth: AuthContext, @Body() dto: CreateReportDto): Promise<ReportView> {
    return this.reports.create(auth, dto);
  }
}
