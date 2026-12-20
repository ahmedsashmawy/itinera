import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  RawBodyRequest,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { CurrentAuth, Public } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { AppError } from '../../common/errors/app-error';
import { CreatePaymentDto } from './dto/payment.dto';
import { PaymentsService } from './payments.service';

/**
 * PAY-01's four session routes plus the signature-only webhook. The webhook is
 * registered before the parameterised paths, and it is the only route in the
 * system that is public and authenticates by signature alone
 * (api-conventions 7).
 */
@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'PAY-01: create the booking’s PaymentIntent (owner)' })
  @ApiCreatedResponse({
    description: 'Stripe Elements needs the client secret; the booking stays Pending Payment.',
    schema: {
      example: {
        paymentId: '66f1c0a1b2c3d4e5f6071829',
        clientSecret: 'pi_3Q..._secret_...',
        status: 'pending',
      },
    },
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'POLICY_NOT_ACCEPTED, HOLD_EXPIRED, or the booking already moved' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (absent, or not the caller’s booking)' })
  create(@Body() dto: CreatePaymentDto, @CurrentAuth() auth: AuthContext) {
    return this.payments.create(auth.userId, dto);
  }

  @Post('webhook')
  @Public()
  @SkipThrottle()
  @HttpCode(200)
  @ApiOperation({ summary: 'PAY-01: confirm a booking from a signed Stripe event (signature only)' })
  @ApiOkResponse({ description: 'Always { received: true } once the signature verifies, including replays.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (signature or body)' })
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ) {
    if (!request.rawBody) {
      throw new AppError('VALIDATION_FAILED', 'The webhook needs the raw request body to verify its signature.');
    }
    return this.payments.handleWebhook(request.rawBody, signature);
  }

  @Get(':id')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'PAY-01: read one payment (owner or admin)' })
  @ApiOkResponse({
    description: 'The stored payment: amount, currency, status.',
    schema: {
      example: {
        id: '66f1c0a1b2c3d4e5f6071829',
        bookingType: 'flight',
        bookingId: '66f1c0a1b2c3d4e5f6071830',
        amountMinor: 25000,
        currency: 'EGP',
        status: 'pending',
        purpose: 'booking',
        createdAt: '2026-11-19T09:00:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  get(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.payments.get(auth.userId, auth.role, id);
  }

  @Post(':id/retry')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'PAY-01: retry a failed payment on the same intent (owner)' })
  @ApiOkResponse({ description: 'The same paymentId and clientSecret; a second intent is never created.' })
  @ApiConflictResponse({ description: 'HOLD_EXPIRED, POLICY_NOT_ACCEPTED or the booking already moved' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  retry(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.payments.retry(auth.userId, id);
  }

  @Post(':id/reconcile')
  @HttpCode(200)
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'PAY-01: reconcile a payment with Stripe (dev-only; owner or admin)' })
  @ApiOkResponse({ description: 'The payment after Stripe’s answer has been applied.' })
  @ApiBadRequestResponse({ description: 'The route is closed unless ENABLE_PAYMENT_RECONCILE is true' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (disabled, absent, or not yours)' })
  reconcile(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.payments.reconcile(auth.userId, auth.role, id);
  }
}
