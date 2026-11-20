import { Body, Controller, Get, Param, Post } from '@nestjs/common';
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
import { CurrentAuth } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { AppError } from '../../common/errors/app-error';
import { BOOKING_TYPES, BookingType } from '../../database/schemas/payment.schema';
import { BookingPoliciesService } from './booking-policies.service';
import { AcceptPoliciesDto } from './dto/policy.dto';

/** `:type` is a path segment, so it is validated here rather than by a DTO. */
export function parseBookingType(value: string): BookingType {
  if (!(BOOKING_TYPES as readonly string[]).includes(value)) {
    throw new AppError('NOT_FOUND', 'No booking with that id.');
  }
  return value as BookingType;
}

/**
 * PAY-02. The two routes sit under `/api/bookings/:type/:id` because the
 * resource is the booking; the policies themselves belong to P3 and P5.
 */
@ApiTags('Payments')
@ApiCookieAuth('access')
@Controller('bookings')
export class BookingPoliciesController {
  constructor(private readonly policies: BookingPoliciesService) {}

  @Get(':type/:id/policies')
  @ApiOperation({ summary: 'PAY-02: read the provider policies before payment (owner)' })
  @ApiOkResponse({
    description: 'The policies the customer must accept, with the version to send back.',
    schema: {
      example: {
        bookingType: 'flight',
        bookingId: '66f1c0a1b2c3d4e5f6071830',
        policyVersion: 1,
        cancellationTiers: [
          { daysBefore: 14, refundPercent: 100 },
          { daysBefore: 7, refundPercent: 75 },
        ],
        baggagePolicy: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 },
        policyAccepted: false,
      },
    },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (absent, not the caller’s, or no policy exists)' })
  get(
    @Param('type') type: string,
    @Param('id') id: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.policies.getPolicies(auth.userId, parseBookingType(type), id);
  }

  @Post(':type/:id/accept-policies')
  @ApiOperation({ summary: 'PAY-02: accept the shown policies and store the timestamp (owner)' })
  @ApiCreatedResponse({
    description: 'The acceptance: version and timestamp. Payment is allowed from now on.',
    schema: {
      example: {
        bookingId: '66f1c0a1b2c3d4e5f6071830',
        policyVersion: 1,
        policyAcceptedAt: '2026-11-19T10:15:00.000Z',
      },
    },
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (policyVersion must be a positive integer)' })
  @ApiConflictResponse({ description: 'VERSION_CONFLICT (policy changed or booking moved)' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  accept(
    @Param('type') type: string,
    @Param('id') id: string,
    @Body() dto: AcceptPoliciesDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.policies.accept(auth.userId, parseBookingType(type), id, dto);
  }
}
