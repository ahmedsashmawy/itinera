import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Comment,
  CommentSchema,
  Like,
  LikeSchema,
  Post,
  PostSchema,
} from '../../database/schemas/post.schema';
import { SharedMediaAdapter } from './adapters/shared-media.adapter';
import { AuthorsController, BlogController, TagsController } from './blog.controller';
import { BlogService } from './blog.service';
import { CommentsController } from './comments.controller';
import { MEDIA } from './ports/media.port';

/**
 * P7's blog lane. Images go through P2's shared `MediaService` (GEN-08) behind
 * the `MEDIA` seam, so the upload rules are the same in every lane.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Post.name, schema: PostSchema },
      { name: Comment.name, schema: CommentSchema },
      { name: Like.name, schema: LikeSchema },
    ]),
  ],
  controllers: [BlogController, CommentsController, TagsController, AuthorsController],
  providers: [BlogService, { provide: MEDIA, useClass: SharedMediaAdapter }],
  exports: [BlogService],
})
export class BlogModule {}
