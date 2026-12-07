import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

import { CABIN_CLASSES, type CabinClass } from '../flight-vocabulary';
import { PageQueryDto } from '../../../common/pagination/pagination';

/**
 * FLT-11, FLT-12, FLT-15 — `GET /api/flights/search`.
 *
 * Public and cookie-free (`api-conventions.md` 7). The client sends ids, dates
 * and choices only; it never sends a price (`api-conventions.md` 11).
 *
 * The date is a calendar date at the departure airport, converted to a UTC range
 * by P1's timezone utility (`api-conventions.md` 8), not here.
 *
 * `api-conventions.md` 5 and `docs/plan/P4.md` 7: the request accepts
 * `passengers` or `adults`/`children`/`infants`; required seats are
 * `adults + children`, and an infant pays 10% of the fare and occupies no seat.
 */

const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_CODE = /^[A-Z]{3}$/;

export const FLIGHT_SORTS = ['price', 'duration', 'departure'] as const;
export type FlightSort = (typeof FLIGHT_SORTS)[number];

export class SearchFlightsQueryDto extends PageQueryDto {
  /** `airports._id` is the IATA code (`api-conventions.md` 3). */
  @ApiProperty({ example: 'CAI', description: 'Departure airport IATA code.' })
  @IsString()
  @Matches(IATA_CODE, { message: 'must be a three-letter IATA code' })
  departureAirportId!: string;

  @ApiProperty({ example: 'DXB', description: 'Arrival airport IATA code.' })
  @IsString()
  @Matches(IATA_CODE, { message: 'must be a three-letter IATA code' })
  arrivalAirportId!: string;

  @ApiProperty({
    example: '2026-12-01',
    description: 'Calendar date in the departure airport zone.',
  })
  @IsString()
  @Matches(ISO_CALENDAR_DATE, { message: 'must be a YYYY-MM-DD calendar date' })
  departureDate!: string;

  /** FLT-12: present means a round trip, and the response carries return options. */
  @ApiPropertyOptional({
    example: '2026-12-08',
    description: 'Present means a round trip; the response adds returnData.',
  })
  @IsOptional()
  @IsString()
  @Matches(ISO_CALENDAR_DATE, { message: 'must be a YYYY-MM-DD calendar date' })
  returnDate?: string;

  /** FLT-11: the total number of passengers, when the client sends one figure. */
  @ApiPropertyOptional({ example: 2, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  passengers?: number;

  /** FLT-12: the per-type form of the passenger count; infants take no seat. */
  @ApiPropertyOptional({ example: 2, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  adults?: number;

  @ApiPropertyOptional({ example: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  children?: number;

  @ApiPropertyOptional({ example: 1, minimum: 0, description: 'Takes no seat.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  infants?: number;

  /** FLT-12 (c): an optional cabin-class filter. */
  @ApiPropertyOptional({ enum: CABIN_CLASSES, example: 'economy' })
  @IsOptional()
  @IsEnum(CABIN_CLASSES as unknown as object)
  cabinClass?: CabinClass;

  /** FLT-15: inclusive bounds, both in minor units. min > max is a 400. */
  @ApiPropertyOptional({ example: 100000, minimum: 0, description: 'Minor units.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPriceMinor?: number;

  @ApiPropertyOptional({ example: 900000, minimum: 0, description: 'Minor units.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPriceMinor?: number;

  /** FLT-15: sort by price, duration or departure time. */
  @ApiPropertyOptional({ enum: FLIGHT_SORTS, example: 'price' })
  @IsOptional()
  @IsIn(FLIGHT_SORTS)
  sort?: FlightSort;

  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Page number for round-trip returnData.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  returnPage?: number;
}
