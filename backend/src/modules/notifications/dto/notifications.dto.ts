import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

import { PageQueryDto } from '../../../common/pagination/pagination';

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
};

/** GEN-01: the caller's notifications, newest first; `?unread=true` narrows to unread. */
export class NotificationQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ example: true, description: 'Only notifications not read yet.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  unread?: boolean;
}

export class MarkAllReadResponse {
  @ApiProperty({ example: 3, description: 'Rows that had no readAt before this call.' })
  updated: number;
  @ApiProperty({ example: 0, description: 'Unread notifications left for the caller.' })
  unreadCount: number;
}
