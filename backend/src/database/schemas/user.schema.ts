import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserRole = 'user' | 'moderator' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'deactivated';
export type ProviderType = 'airline' | 'hotel';

export const USER_ROLES: UserRole[] = ['user', 'moderator', 'admin'];
export const USER_STATUSES: UserStatus[] = ['active', 'suspended', 'deactivated'];

/**
 * users - docs/design/data-model.md section 1. Writes: P1, P2.
 */
@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop()
  phone?: string;

  @Prop({ required: true })
  preferredCurrency: string;

  @Prop({ required: true, enum: USER_ROLES, default: 'user' })
  role: UserRole;

  @Prop({ enum: ['airline', 'hotel'] })
  providerType?: ProviderType;

  @Prop({ type: Types.ObjectId })
  providerId?: Types.ObjectId;

  @Prop({ required: true, enum: USER_STATUSES, default: 'active' })
  status: UserStatus;

  @Prop({ required: true, default: false })
  mustChangePassword: boolean;

  @Prop({ required: true, type: Date })
  consentAcceptedAt: Date;

  @Prop({ type: Date })
  emailVerifiedAt?: Date;

  @Prop({ required: true, default: 0, min: 0 })
  failedLoginAttempts: number;

  @Prop({ type: Date })
  lockedUntil?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<User>;

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ role: 1, status: 1 });
UserSchema.index({ role: 1, providerType: 1, providerId: 1 });