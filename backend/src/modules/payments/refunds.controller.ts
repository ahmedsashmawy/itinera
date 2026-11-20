import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentAuth } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { RefundsService } from './refunds.service';

/**
 * PAY-03's one route. A refund is created by a cancellation in P4 or P6; this
 * only reads it back, for the booking's owner or an admin. The `refunds` row is
 * the record of what Stripe was asked to send and what it answered.
 */
@ApiTags('Payments')
@ApiCookieAuth('access')
@Controller('refunds')
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'PAY-03: read one refund (booking owner or admin)' })
  @ApiOkResponse({
    description: 'The refund: amount, currency, status and the reason it was issued.',
    schema: {
      example: {
        id: '66f1c0a1b2c3d4e5f6071831',
        paymentId: '66f1c0a1b2c3d4e5f6071829',
        bookingId: '66f1c0a1b2c3d4e5f6071830',
        bookingType: 'flight',
        amountMinor: 18750,
        currency: 'USD',
        status: 'refunded',
        reason: 'customer_cancellation',
        createdAt: '2026-11-19T10:20:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (absent, or the caller neither owns it nor is an admin)' })
  get(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.refunds.get(auth.userId, auth.role, id);
  }
}
