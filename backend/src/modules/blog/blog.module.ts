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
import { LocalMediaAdapter } from './adapters/local-media.adapter';
import { AuthorsController, BlogController, TagsController } from './blog.controller';
import { BlogService } from './blog.service';
import { CommentsController } from './comments.controller';
import { MEDIA } from './ports/media.port';

/**
 * P7's blog lane. The media binding is a local stand-in for P2's shared
 * service (GEN-08); P2 replaces the one provider line when it merges.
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
  providers: [BlogService, { provide: MEDIA, useClass: LocalMediaAdapter }],
  exports: [BlogService],
})
export class BlogModule {}
