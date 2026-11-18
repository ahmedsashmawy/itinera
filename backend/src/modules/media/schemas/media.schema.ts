import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

import { MEDIA_OWNER_TYPES, MediaMime, MediaOwnerType } from '../media.types';

/** `media` - docs/design/data-model.md 28. The file lives on disk; this is its metadata. */
@Schema({ collection: 'media', timestamps: { createdAt: true, updatedAt: false } })
export class Media {
  _id: Types.ObjectId;

  @Prop({ type: String, required: true, enum: MEDIA_OWNER_TYPES })
  ownerType: MediaOwnerType;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  ownerId: Types.ObjectId;

  @Prop({ type: String, required: true })
  url: string;

  @Prop({ type: String, required: true, enum: ['image/jpeg', 'image/png'] })
  mime: MediaMime;

  @Prop({ type: Number, required: true, min: 1 })
  sizeBytes: number;

  createdAt: Date;
}

export type MediaDocument = HydratedDocument<Media>;
export const MediaSchema = SchemaFactory.createForClass(Media);

MediaSchema.index({ ownerType: 1, ownerId: 1 });
