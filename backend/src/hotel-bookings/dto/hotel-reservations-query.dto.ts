import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';

import { HOTEL_BOOKING_STATUSES, type HotelBookingStatus } from '../hotel-booking.enums';

const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * HTL-22 — `GET /api/hotels/:id/reservations`, the hotel's moderator only.
 * Optional filters: status, and stays overlapping `from`..`to` (hotel-local dates).
 *
 * TODO(P1): `page` comes from P1's pagination query DTO.
 */
export class HotelReservationsQueryDto {
  @ApiPropertyOptional({ enum: HOTEL_BOOKING_STATUSES, example: 'confirmed' })
  @IsOptional()
  @IsIn(HOTEL_BOOKING_STATUSES)
  status?: HotelBookingStatus;

  @ApiPropertyOptional({ description: 'Stays overlapping this date or later (hotel-local).', example: '2026-12-01' })
  @IsOptional()
  @Matches(ISO_CALENDAR_DATE, { message: 'from must be a YYYY-MM-DD calendar date' })
  from?: string;

  @ApiPropertyOptional({ description: 'Stays overlapping this date or earlier (hotel-local).', example: '2026-12-31' })
  @IsOptional()
  @Matches(ISO_CALENDAR_DATE, { message: 'to must be a YYYY-MM-DD calendar date' })
  to?: string;
}
