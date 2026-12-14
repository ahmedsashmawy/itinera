import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';

import { BOOKING_GROUPS, type BookingGroup } from '../flight-vocabulary';

/**
 * FLT-26 — `POST /api/flight-bookings/:id/cancel`.
 *
 * `{confirm: false}` returns the refund computed from the airline's tiers and
 * changes nothing; `{confirm: true}` performs it. The plan makes the preview the
 * default shape of the same route rather than a second endpoint (`PLAN.md` 7,
 * destructive calls).
 *
 * `confirm` is required, so a client that forgets it cannot cancel by accident.
 */
export class CancelFlightBookingDto {
  @ApiProperty({
    example: false,
    description: 'false previews the refund and changes nothing; true cancels.',
  })
  @IsBoolean()
  confirm!: boolean;
}

/**
 * FLT-25 — `GET /api/flight-bookings`: the caller's own bookings, newest first,
 * rendered in the three groups the requirement names. Page size is fixed at 10.
 */
export class ListFlightBookingsQueryDto {
  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Page size is fixed at 10.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ enum: BOOKING_GROUPS, example: 'upcoming' })
  @IsOptional()
  @IsIn(BOOKING_GROUPS)
  group?: BookingGroup;
}

/** One target segment for FLT-27 flight change (same route and cabin class). */
export class ChangeFlightSegmentDto {
  @ApiProperty({ example: '6708f1a1c2b3d4e5f6071829', description: 'Target flight id.' })
  @IsMongoId()
  flightId!: string;

  @ApiProperty({ example: '6708f1a1c2b3d4e5f607182a', description: 'Target cabin id on that flight.' })
  @IsMongoId()
  cabinId!: string;
}

/**
 * FLT-27 — `PATCH /api/flight-bookings/:id/change-flight`.
 * Carries one target per segment (same count as the booking: 1 for one-way, 2 for round-trip).
 */
export class ChangeFlightBookingDto {
  @ApiProperty({
    type: [ChangeFlightSegmentDto],
    example: [{ flightId: '6708f1a1c2b3d4e5f6071829', cabinId: '6708f1a1c2b3d4e5f607182a' }],
    description: 'Target segments in the same order as the booking segments.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => ChangeFlightSegmentDto)
  segments!: ChangeFlightSegmentDto[];
}
