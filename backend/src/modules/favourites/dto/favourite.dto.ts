import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsMongoId, IsOptional } from 'class-validator';

import { PageQueryDto } from '../../../common/pagination/pagination';
import { FAVOURITE_TARGET_TYPES, FavouriteTargetType } from '../schemas/favourite.schema';

export class CreateFavouriteDto {
  @ApiProperty({ enum: FAVOURITE_TARGET_TYPES, example: 'hotel' })
  @IsIn(FAVOURITE_TARGET_TYPES as unknown as string[])
  targetType: FavouriteTargetType;

  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34cd' })
  @IsMongoId()
  targetId: string;
}

export class ListFavouritesQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: FAVOURITE_TARGET_TYPES, example: 'hotel' })
  @IsOptional()
  @IsIn(FAVOURITE_TARGET_TYPES as unknown as string[])
  type?: FavouriteTargetType;
}
