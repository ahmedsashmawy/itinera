import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';

import { BOOKING_STATUSES, type BookingStatus } from '../../common/enums/booking-status';
import { PageQueryDto } from '../../common/pagination/pagination';

const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * HTL-22 — `GET /api/hotels/:id/reservations`, the hotel's moderator only.
 * Optional filters: status, and stays overlapping `from`..`to` (hotel-local dates).
 */
export class HotelReservationsQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: BOOKING_STATUSES, example: 'confirmed' })
  @IsOptional()
  @IsIn(BOOKING_STATUSES)
  status?: BookingStatus;

  @ApiPropertyOptional({ description: 'Stays overlapping this date or later (hotel-local).', example: '2026-12-01' })
  @IsOptional()
  @Matches(ISO_CALENDAR_DATE, { message: 'from must be a YYYY-MM-DD calendar date' })
  from?: string;

  @ApiPropertyOptional({ description: 'Stays overlapping this date or earlier (hotel-local).', example: '2026-12-31' })
  @IsOptional()
  @Matches(ISO_CALENDAR_DATE, { message: 'to must be a YYYY-MM-DD calendar date' })
  to?: string;
}
