import { ApiProperty } from '@nestjs/swagger';
import { Types } from 'mongoose';

import { AuditAction, AuditLog, AuditMetadata } from '../../database/schemas/audit-log.schema';

export class AuditLogView {
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34cd' }) _id: string;
  @ApiProperty({
    example: '674a1f0e8b3c2a0012ab34ce',
    description: 'The administrator who acted.',
  })
  actorId: string;
  @ApiProperty({
    enum: [
      'account_suspended',
      'content_deleted',
      'provider_deactivated',
      'moderator_created',
      'admin_password_reset',
      'report_decided',
    ],
  })
  action: AuditAction;
  @ApiProperty({ example: 'user' }) targetType: string;
  @ApiProperty({ example: '674a1f0e8b3c2a0012ab34cf' }) targetId: string;
  @ApiProperty({
    example: { previousStatus: 'active', role: 'user' },
    description: 'Flat primitives only; the writer refuses anything that looks like a secret.',
  })
  metadata: AuditMetadata;
  @ApiProperty() createdAt: string;
}

export interface AuditLogRow
  extends Pick<AuditLog, 'actorId' | 'action' | 'targetType' | 'targetId' | 'metadata' | 'createdAt'> {
  _id: Types.ObjectId;
}

export function toAuditLogView(row: AuditLogRow): AuditLogView {
  return {
    _id: row._id.toString(),
    actorId: row.actorId.toString(),
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId.toString(),
    metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(),
  };
}
