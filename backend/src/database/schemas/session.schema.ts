import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

/**
 * sessions - docs/design/data-model.md section 2, ADR-0005, ADR-0006.
 * One row per login. The guard reads it by _id on every request.
 */
@Schema({ collection: 'sessions' })
export class Session {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId: Types.ObjectId;

  @Prop({ required: true })
  refreshJtiHash: string;

  @Prop({ required: true, type: Date })
  lastActivityAt: Date;

  @Prop({ required: true, type: Date })
  expiresAt: Date;

  @Prop({ type: Date })
  revokedAt?: Date;

  @Prop()
  ip?: string;

  @Prop()
  userAgent?: string;
}

export type SessionDocument = HydratedDocument<Session>;

export const SessionSchema = SchemaFactory.createForClass(Session);
SessionSchema.index({ userId: 1, revokedAt: 1 });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });