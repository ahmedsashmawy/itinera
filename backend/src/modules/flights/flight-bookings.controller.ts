import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';

import { AuthContext, CurrentAuth, Roles } from '../../common/auth/auth.decorators';
import { ParseObjectIdPipe } from '../../common/validation/parse-object-id.pipe';
import {
  CancelFlightBookingDto,
  ChangeFlightBookingDto,
  ListFlightBookingsQueryDto,
} from './dto/flight-booking-actions.dto';
import { CompleteFlightBookingDto } from './dto/complete-flight-booking.dto';
import { HoldFlightBookingDto } from './dto/hold-flight-booking.dto';
import { FlightBookingsService } from './flight-bookings.service';

/**
 * FLT-19, FLT-21, FLT-22, FLT-23, FLT-25, FLT-26 — the flight booking routes.
 *
 * Two calls, not one (`PLAN.md` 6, 8.1b): `POST /hold` creates the Pending
 * Payment booking and takes the inventory; `POST /` attaches the passengers and
 * fixes the total. Everything else reads the caller's own bookings.
 */
@ApiTags('Flights')
@ApiCookieAuth('access')
@Roles('user')
@Controller('flight-bookings')
export class FlightBookingsController {
  constructor(private readonly bookings: FlightBookingsService) {}

  @Post('hold')
  @ApiOperation({ summary: 'Reserve seats and open a ten-minute Pending Payment hold (FLT-22)' })
  @ApiOkResponse({
    description: 'The hold, its expiry and the seats it took.',
    schema: {
      example: {
        bookingId: '66f1a0c2b1d4e5f6a7b8c9e0',
        type: 'one_way',
        status: 'pending_payment',
        holdExpiresAt: '2026-12-01T08:40:00.000Z',
        totalMinor: 24500,
        passengerCounts: { adults: 1, children: 0, infants: 0 },
        segments: [
          {
            flightId: '66f1a0c2b1d4e5f6a7b8c9d0',
            cabinId: '66f1a0c2b1d4e5f6a7b8c9d2',
            cabinClass: 'economy',
            departureUtc: '2026-12-01T08:30:00.000Z',
            arrivalUtc: '2026-12-01T12:05:00.000Z',
            departureTimeZone: 'Africa/Cairo',
            arrivalTimeZone: 'Asia/Dubai',
            priceMinor: 24500,
            baggage: {
              freeBags: 1,
              maxBagKg: 23,
              extraBagPriceMinor: 2500,
              maxExtraBags: 2,
            },
          },
        ],
      },
    },
  })
  hold(@Body() dto: HoldFlightBookingDto, @CurrentAuth() auth: AuthContext) {
    return this.bookings.hold(dto, auth.userId);
  }

  @Post()
  @ApiOperation({
    summary: 'Attach passengers and baggage to a live hold and fix the total (FLT-19, FLT-21)',
  })
  @ApiOkResponse({ description: 'The booking summary shown before payment.' })
  complete(@Body() dto: CompleteFlightBookingDto, @CurrentAuth() auth: AuthContext) {
    return this.bookings.complete(dto, auth.userId);
  }

  @Get()
  @ApiOperation({
    summary: 'List the caller own bookings, grouped upcoming, past or cancelled (FLT-25)',
  })
  @ApiOkResponse({
    description: 'Page size 10; each row carries its group.',
    schema: {
      example: {
        data: [
          {
            bookingId: '66f1a0c2b1d4e5f6a7b8c9e0',
            reference: 'TRV-7KQ2M9',
            type: 'one_way',
            status: 'confirmed',
            group: 'upcoming',
            departureUtc: '2026-12-01T08:30:00.000Z',
            timeZone: 'Africa/Cairo',
            flightNumber: 'MS-701',
            cabinClass: 'economy',
            totalMinor: 24500,
            passengerCount: 1,
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  list(@Query() query: ListFlightBookingsQueryDto, @CurrentAuth() auth: AuthContext) {
    return this.bookings.list(auth.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Open the full details of one own booking (FLT-25)' })
  @ApiOkResponse({ description: 'The booking with passengers, segments and, if cancelled, its refund state.' })
  detail(@Param('id', ParseObjectIdPipe) id: string, @CurrentAuth() auth: AuthContext) {
    return this.bookings.detail(id, auth.userId);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Preview the tier refund with confirm:false, then cancel with confirm:true (FLT-26)',
  })
  @ApiOkResponse({
    description:
      'The computed refund; no state changes while preview is true. A performed cancellation also carries the issued refund (PAY-03) as refundId and refundStatus.',
    schema: {
      example: {
        bookingId: '66f1a0c2b1d4e5f6a7b8c9e0',
        status: 'confirmed',
        preview: true,
        daysBefore: 12,
        refundPercent: 75,
        refundMinor: 18375,
        feeMinor: 6125,
        totalMinor: 24500,
      },
    },
  })
  cancel(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: CancelFlightBookingDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.bookings.cancel(id, auth.userId, dto.confirm);
  }

  @Patch(':id/change-flight')
  @ApiOperation({
    summary: 'Change a Confirmed flight booking to another flight on the same route and cabin (FLT-27)',
  })
  @ApiOkResponse({
    description:
      'Immediate swap for deltaMinor <= 0 (with refundId/refundStatus when lower fare), or a fare_difference PaymentIntent awaiting webhook settlement when deltaMinor > 0.',
    schema: {
      example: {
        bookingId: '66f1a0c2b1d4e5f6a7b8c9e0',
        reference: 'TRV-7KQ2M9',
        status: 'confirmed',
        settled: false,
        deltaMinor: 5000,
        totalMinor: 24500,
        newTotalMinor: 29500,
        paymentId: '66f1c0a1b2c3d4e5f6071829',
        clientSecret: 'pi_3Q..._secret_...',
        paymentStatus: 'pending',
        expiresAt: '2027-12-01T08:40:00.000Z',
      },
    },
  })
  changeFlight(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ChangeFlightBookingDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.bookings.changeFlight(id, dto, auth.userId);
  }

  @Get(':id/e-ticket')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Download the PDF e-ticket of a paid booking (FLT-23)' })
  @ApiOkResponse({ description: 'A PDF, with Content-Disposition: attachment.' })
  async eTicket(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentAuth() auth: AuthContext,
    @Res() response: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.bookings.eTicket(id, auth.userId);
    response.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(buffer.length),
    });
    response.send(buffer);
  }

  @Get(':id/ics')
  @ApiProduces('text/calendar')
  @ApiOperation({ summary: 'Download the calendar entry of a paid booking (FLT-23)' })
  @ApiOkResponse({ description: 'An RFC 5545 calendar, with Content-Disposition: attachment.' })
  async exportIcs(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentAuth() auth: AuthContext,
    @Res() response: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.bookings.exportIcs(id, auth.userId);
    response.set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': String(buffer.length),
    });
    response.send(buffer);
  }
}
