import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export const FAVOURITE_TARGET_TYPES = ['hotel', 'itinerary'] as const;
export type FavouriteTargetType = (typeof FAVOURITE_TARGET_TYPES)[number];

/** `favourites` - docs/design/data-model.md 24 (BON-02). */
@Schema({ collection: 'favourites', timestamps: { createdAt: true, updatedAt: false } })
export class Favourite {
  _id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true, ref: 'User' })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: FAVOURITE_TARGET_TYPES })
  targetType: FavouriteTargetType;

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  targetId: Types.ObjectId;

  createdAt: Date;
}

export type FavouriteDocument = HydratedDocument<Favourite>;
export const FavouriteSchema = SchemaFactory.createForClass(Favourite);

FavouriteSchema.index({ userId: 1, targetType: 1, targetId: 1 }, { unique: true });
FavouriteSchema.index({ userId: 1, createdAt: -1 });
