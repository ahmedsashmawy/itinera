import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';
import { BOOKING_TYPES, BookingType } from '../../../database/schemas/payment.schema';

/** The client sends ids only; amount and currency come from the stored booking (PAY-01, PAY-04). */
export class CreatePaymentDto {
  @ApiProperty({ enum: BOOKING_TYPES, example: 'flight', description: 'Which vertical owns the booking.' })
  @IsIn(BOOKING_TYPES)
  bookingType: BookingType;

  @ApiProperty({ example: '66f1c0a1b2c3d4e5f6071829', description: 'The Pending Payment booking to pay for.' })
  @IsString()
  @Matches(/^[0-9a-f]{24}$/i, { message: 'must be a 24-character ObjectId' })
  bookingId: string;
}
