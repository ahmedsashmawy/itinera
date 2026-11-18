import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsInt,
  IsMongoId,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * FLT-22 — `POST /api/flight-bookings/hold`.
 *
 * `PLAN.md` 6 and 8.1b: this call creates the Pending Payment booking and takes
 * the inventory in one transaction. It carries no passengers and no price: the
 * hold needs the seat count and the cabin, and the total is computed from the
 * stored fares. Passengers arrive at `POST /api/flight-bookings`.
 *
 * One segment is a one-way booking, two are a round trip (FLT-12).
 */

export class HoldSegmentDto {
  @IsMongoId()
  flightId!: string;

  @IsMongoId()
  cabinId!: string;
}

export class PassengerCountsDto {
  @IsInt()
  @Min(0)
  adults!: number;

  @IsInt()
  @Min(0)
  children!: number;

  @IsInt()
  @Min(0)
  infants!: number;
}

export class HoldFlightBookingDto {
  @ValidateNested({ each: true })
  @Type(() => HoldSegmentDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  segments!: HoldSegmentDto[];

  @ValidateNested()
  @Type(() => PassengerCountsDto)
  passengerCounts!: PassengerCountsDto;
}
