import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

import { RATING_MAX, RATING_MIN, REVIEW_COMMENT_MAX, REVIEW_REPLY_MAX } from '../hotel-booking.constants';

/**
 * `reviews` — `docs/design/data-model.md` 14, schema owner P6.
 * Writers: P6 (HTL-23, HTL-26), P2 (GEN-10 hide and delete).
 */
export const REVIEW_MODEL = 'Review';

const ReplySchema = new MongooseSchema(
  {
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: REVIEW_REPLY_MAX },
    moderatorId: { type: MongooseSchema.Types.ObjectId, required: true, ref: 'User' },
    at: { type: Date, required: true },
  },
  { _id: false },
);

@Schema({ collection: 'reviews', timestamps: { createdAt: true, updatedAt: false }, versionKey: false })
export class ReviewModel {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, ref: 'Hotel' })
  hotelId!: Types.ObjectId;

  /** One review per reservation, however many rooms it has (HTL-23). */
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, ref: 'HotelBooking' })
  bookingId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({
    type: Number,
    required: true,
    min: RATING_MIN,
    max: RATING_MAX,
    validate: { validator: Number.isInteger, message: 'rating must be a whole number' },
  })
  rating!: number;

  @Prop({ type: String, trim: true, maxlength: REVIEW_COMMENT_MAX })
  comment?: string;

  /** HTL-26 (bonus): at most one reply, hidden with the review. */
  @Prop({ type: ReplySchema, default: null })
  reply?: { body: string; moderatorId: Types.ObjectId; at: Date } | null;

  @Prop({ type: Boolean, required: true, default: false })
  isHidden!: boolean;

  createdAt!: Date;
}

export type ReviewDocument = HydratedDocument<ReviewModel>;

export const ReviewSchema = SchemaFactory.createForClass(ReviewModel);

ReviewSchema.index({ bookingId: 1 }, { unique: true });
/** HTL-24: a hotel's reviews, newest first. */
ReviewSchema.index({ hotelId: 1, createdAt: -1 });
