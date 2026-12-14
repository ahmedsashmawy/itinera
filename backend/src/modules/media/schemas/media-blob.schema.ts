import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

import { MEDIA_OWNER_TYPES, MediaMime, MediaOwnerType } from '../media.types';

/**
 * `media_blobs` — cloud-persistent image bytes backed by MongoDB so stateless
 * cloud deployments never lose uploaded files across restarts or redeploys.
 */
@Schema({ collection: 'media_blobs' })
export class MediaBlob {
  _id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  mediaId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: MEDIA_OWNER_TYPES })
  ownerType: MediaOwnerType;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  ownerId: Types.ObjectId;

  @Prop({ type: String, required: true })
  filename: string;

  @Prop({ type: String, required: true, enum: ['image/jpeg', 'image/png'] })
  mime: MediaMime;

  @Prop({ type: Buffer, required: true })
  data: Buffer;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;
}

export type MediaBlobDocument = HydratedDocument<MediaBlob>;
export const MediaBlobSchema = SchemaFactory.createForClass(MediaBlob);

MediaBlobSchema.index({ ownerType: 1, ownerId: 1, filename: 1 }, { unique: true });
MediaBlobSchema.index({ mediaId: 1 });
