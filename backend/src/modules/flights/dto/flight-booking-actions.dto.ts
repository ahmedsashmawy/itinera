import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Min } from 'class-validator';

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
  @IsBoolean()
  confirm!: boolean;
}

/**
 * FLT-25 — `GET /api/flight-bookings`: the caller's own bookings, newest first,
 * rendered in the three groups the requirement names. Page size is fixed at 10.
 */
export class ListFlightBookingsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsIn(BOOKING_GROUPS)
  group?: BookingGroup;
}
