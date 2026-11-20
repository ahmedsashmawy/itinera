import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

import { PageQueryDto } from '../../common/pagination/pagination';
import { BOOKING_GROUPS, type BookingGroup } from '../hotel-booking.constants';

/** HTL-20 — `GET /api/hotel-bookings` (`PLAN.md` 6, Grouping): optional group filter, 10 per page. */
export class MyHotelBookingsQueryDto extends PageQueryDto {
  @ApiPropertyOptional({
    enum: BOOKING_GROUPS,
    description: 'Only this group. Upcoming: Confirmed or Pending Payment before check-out; Past: Completed, Expired, or check-out passed; Cancelled.',
    example: 'upcoming',
  })
  @IsOptional()
  @IsIn(BOOKING_GROUPS)
  group?: BookingGroup;
}
