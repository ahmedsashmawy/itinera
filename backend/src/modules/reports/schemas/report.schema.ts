import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

import { REPORT_STATUSES, REPORT_TARGET_TYPES, ReportStatus, ReportTargetType } from '../report.types';

/**
 * `reports` - docs/design/data-model.md 25. Schema owner and sole writer P2
 * (GEN-09, GEN-10). `resolvedBy` and `resolvedAt` are absent until an admin resolves
 * the report; the unique key is the "at most once per item" rule GEN-09 states.
 */
@Schema({ collection: 'reports', timestamps: { createdAt: true, updatedAt: false } })
export class Report {
  _id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  reporterId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: REPORT_TARGET_TYPES })
  targetType: ReportTargetType;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  targetId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  reason: string;

  @Prop({ type: String, required: true, enum: REPORT_STATUSES, default: 'open' })
  status: ReportStatus;

  @Prop({ type: SchemaTypes.ObjectId })
  resolvedBy?: Types.ObjectId;

  @Prop({ type: Date })
  resolvedAt?: Date;

  createdAt: Date;
}

export type ReportDocument = HydratedDocument<Report>;
export const ReportSchema = SchemaFactory.createForClass(Report);

ReportSchema.index({ status: 1, createdAt: -1 });
ReportSchema.index({ targetType: 1, targetId: 1, status: 1 });
ReportSchema.index({ reporterId: 1, targetType: 1, targetId: 1 }, { unique: true });
