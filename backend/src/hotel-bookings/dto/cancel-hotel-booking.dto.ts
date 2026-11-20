import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

/**
 * HTL-21 — `POST /api/hotel-bookings/:id/cancel` (`PLAN.md` 7, destructive calls):
 * `{confirm:false}` returns the computed refund and changes nothing,
 * `{confirm:true}` cancels the whole reservation. There is no partial form.
 */
export class CancelHotelBookingDto {
  @ApiProperty({
    description: 'false returns the refund preview and changes nothing; true cancels the whole reservation.',
    example: false,
  })
  @IsBoolean()
  confirm!: boolean;
}
