import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsIn, IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';

import { PageQueryDto } from '../../../common/pagination/pagination';
import { AUDIT_ACTIONS, AuditAction } from '../../../database/schemas/audit-log.schema';

/** GEN-07 read filters. `action` is the closed six-literal vocabulary. */
export class AuditLogQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ example: '674a1f0e8b3c2a0012ab34cd' })
  @IsOptional()
  @IsMongoId()
  actorId?: string;

  @ApiPropertyOptional({ enum: AUDIT_ACTIONS, example: 'account_suspended' })
  @IsOptional()
  @IsIn(AUDIT_ACTIONS as unknown as string[])
  action?: AuditAction;

  @ApiPropertyOptional({ example: 'user' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  targetType?: string;

  @ApiPropertyOptional({ example: '2026-11-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30T23:59:59.999Z' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}
