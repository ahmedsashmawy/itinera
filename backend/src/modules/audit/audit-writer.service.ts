import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { AppError } from '../../common/errors/app-error';
import { parseObjectId } from '../../common/validation/object-id';
import {
  AUDIT_ACTIONS,
  AuditAction,
  AuditLog,
  AuditLogDocument,
  AuditMetadata,
} from '../../database/schemas/audit-log.schema';

const SECRET_KEY_PATTERN = /(password|secret|token|authorization|cookie|hash)/i;

export interface AuditOptions {
  session?: ClientSession;
}

/**
 * docs/design/modules.md 8: `record(actorId, action, targetType, targetId, metadata)`.
 * Append-only, a closed set of action literals, flat primitive metadata, never a secret.
 * Accepts an optional Mongo session for transactional paths.
 */
@Injectable()
export class AuditWriter {
  constructor(@InjectModel(AuditLog.name) private readonly auditLogs: Model<AuditLogDocument>) {}

  async record(
    actorId: Types.ObjectId | string,
    action: AuditAction,
    targetType: string,
    targetId: Types.ObjectId | string,
    metadata: AuditMetadata = {},
    options?: AuditOptions,
  ): Promise<void> {
    if (!AUDIT_ACTIONS.includes(action)) {
      throw new AppError('VALIDATION_FAILED', 'Unknown audit action.', [
        { field: 'action', issue: `must be one of ${AUDIT_ACTIONS.join(', ')}` },
      ]);
    }
    if (!targetType || !targetType.trim()) {
      throw new AppError('VALIDATION_FAILED', 'An audit entry needs a target type.', [
        { field: 'targetType', issue: 'must not be empty' },
      ]);
    }
    for (const [key, value] of Object.entries(metadata)) {
      if (SECRET_KEY_PATTERN.test(key)) {
        throw new AppError('VALIDATION_FAILED', 'Audit metadata must never carry secrets.', [
          { field: `metadata.${key}`, issue: 'forbidden secret-like key' },
        ]);
      }
      const primitive = value === null || ['string', 'number', 'boolean'].includes(typeof value);
      if (!primitive) {
        throw new AppError('VALIDATION_FAILED', 'Audit metadata must be flat primitives.', [
          { field: `metadata.${key}`, issue: 'must be a string, number, boolean or null' },
        ]);
      }
    }

    const doc = {
      actorId: parseObjectId(actorId, 'actorId'),
      action,
      targetType: targetType.trim(),
      targetId: parseObjectId(targetId, 'targetId'),
      metadata,
      createdAt: new Date(),
    };

    if (options?.session) {
      await this.auditLogs.create([doc], { session: options.session });
    } else {
      await this.auditLogs.create(doc);
    }
  }
}
