import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

import { RATING_MAX, RATING_MIN, REVIEW_COMMENT_MAX, REVIEW_REPLY_MAX } from '../hotel-booking.constants';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** HTL-23 — `POST /api/hotel-bookings/:id/review`. Rating required, comment optional. */
export class CreateReviewDto {
  @ApiProperty({ description: 'Whole number from 1 to 5.', example: 5, minimum: RATING_MIN, maximum: RATING_MAX })
  @IsInt()
  @Min(RATING_MIN)
  @Max(RATING_MAX)
  rating!: number;

  @ApiPropertyOptional({ maxLength: REVIEW_COMMENT_MAX, example: 'Spotless rooms and a very helpful front desk.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(REVIEW_COMMENT_MAX)
  comment?: string;
}

/**
 * HTL-23 — `PATCH /api/reviews/:id`. Either field may change; the rating stays
 * required on the review, so it cannot be cleared. Sending `comment: null`
 * removes the comment. An empty body is rejected by the service.
 */
export class UpdateReviewDto {
  @ApiPropertyOptional({ example: 4, minimum: RATING_MIN, maximum: RATING_MAX })
  @IsOptional()
  @IsInt()
  @Min(RATING_MIN)
  @Max(RATING_MAX)
  rating?: number;

  @ApiPropertyOptional({
    description: 'New comment; null removes it.',
    maxLength: REVIEW_COMMENT_MAX,
    nullable: true,
    example: 'Still great, but breakfast was slow.',
  })
  @ValidateIf((dto: UpdateReviewDto) => dto.comment !== null && dto.comment !== undefined)
  @Transform(trim)
  @IsString()
  @MaxLength(REVIEW_COMMENT_MAX)
  comment?: string | null;
}

/** HTL-26 (bonus) — `POST /api/reviews/:id/reply`. */
export class ReplyToReviewDto {
  @ApiProperty({ minLength: 1, maxLength: REVIEW_REPLY_MAX, example: 'Thank you for staying with us. We hope to welcome you back.' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(REVIEW_REPLY_MAX)
  body!: string;
}
