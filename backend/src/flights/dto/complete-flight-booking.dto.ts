import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { PASSENGER_TYPES, type PassengerType } from '../booking.enums';

/**
 * FLT-19, FLT-21 — `POST /api/flight-bookings`.
 *
 * `PLAN.md` 6: this is the second call of the two. It attaches the passengers
 * and their extra baggage to the booking the hold created, fixes the total and
 * returns the summary FLT-21 shows before payment. It creates no intent and
 * stores no acceptance: those are PAY-01 and PAY-02 on P7's endpoints.
 *
 * Infants are validated against the hold's passengerCounts, and no infant may
 * outnumber the adults (FLT-12).
 */

const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ExtraBagDto {
  /** FLT-08: capped by the cabin's allowance, checked against the snapshot. */
  @IsInt()
  @Min(1)
  weightKg!: number;
}

export class PassengerDto {
  @IsString()
  @Length(2, 80)
  name!: string;

  @IsString()
  @Matches(ISO_CALENDAR_DATE, { message: 'must be a YYYY-MM-DD calendar date' })
  dob!: string;

  @IsEnum(PASSENGER_TYPES as unknown as object)
  passengerType!: PassengerType;

  @IsString()
  @Length(3, 20)
  passportNo!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExtraBagDto)
  @ArrayMaxSize(10)
  extraBags?: ExtraBagDto[];
}

export class CompleteFlightBookingDto {
  /** The booking the hold created; it must still be `pending_payment` and held. */
  @IsMongoId()
  bookingId!: string;

  @ValidateNested({ each: true })
  @Type(() => PassengerDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(9)
  passengers!: PassengerDto[];
}
