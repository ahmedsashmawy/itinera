import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

import { PageQueryDto } from '../../../common/pagination/pagination';
import {
  REPORT_DECISIONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  ReportDecision,
  ReportStatus,
  ReportTargetType,
} from '../report.types';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateReportDto {
  @ApiProperty({ enum: REPORT_TARGET_TYPES, example: 'post' })
  @IsIn(REPORT_TARGET_TYPES as unknown as string[])
  targetType: ReportTargetType;

  @ApiProperty({
    example: '674a1f0e8b3c2a0012ab34cd',
    description: 'The post, comment, review or itinerary being reported.',
  })
  @IsMongoId()
  targetId: string;

  @ApiProperty({
    example: 'Spam: the post is an unrelated affiliate link.',
    description: 'Required and non-empty (data-model.md section 25).',
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}

export class ReportsQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: REPORT_STATUSES, default: 'open' })
  @IsOptional()
  @IsIn(REPORT_STATUSES as unknown as string[])
  status?: ReportStatus;

  @ApiPropertyOptional({ enum: REPORT_TARGET_TYPES })
  @IsOptional()
  @IsIn(REPORT_TARGET_TYPES as unknown as string[])
  targetType?: ReportTargetType;
}

export class ResolveReportDto {
  @ApiProperty({
    enum: REPORT_DECISIONS,
    example: 'hide',
    description: 'dismiss keeps the content, hide sets isHidden, delete removes it.',
  })
  @IsIn(REPORT_DECISIONS as unknown as string[])
  action: ReportDecision;
}

export class ReportReporterView {
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34cd' }) _id: string;
  @ApiProperty({ example: 'Test Traveller' }) name: string;
  @ApiProperty({ example: 'traveller@example.com' }) email: string;
}

export class ReportTargetView {
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34ce' }) _id: string;
  @ApiProperty({ enum: REPORT_TARGET_TYPES, example: 'post' }) type: ReportTargetType;
  @ApiProperty({ example: true }) exists: boolean;
  @ApiPropertyOptional({ example: 'Ten days in Cairo on a budget' }) preview?: string;
}

export class ReportView {
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34cf' }) _id: string;
  @ApiProperty({ type: ReportReporterView }) reporter: ReportReporterView;
  @ApiProperty({ enum: REPORT_TARGET_TYPES }) targetType: ReportTargetType;
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34ce' }) targetId: string;
  @ApiProperty({ type: ReportTargetView }) target: ReportTargetView;
  @ApiProperty({ example: 'Spam: the post is an unrelated affiliate link.' }) reason: string;
  @ApiProperty({ enum: REPORT_STATUSES }) status: ReportStatus;
  @ApiPropertyOptional({ example: '674a1f0e8b3c2a0012ab34d0' }) resolvedBy?: string;
  @ApiPropertyOptional({ example: '2026-11-18T10:00:00.000Z' }) resolvedAt?: string;
  @ApiProperty({ example: '2026-11-18T09:30:00.000Z' }) createdAt: string;
}

export class ContentActionView {
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34ce' }) _id: string;
  @ApiProperty({ enum: REPORT_TARGET_TYPES }) type: ReportTargetType;
  @ApiPropertyOptional({ example: true }) isHidden?: boolean;
  @ApiPropertyOptional({ example: true }) deleted?: boolean;
}
