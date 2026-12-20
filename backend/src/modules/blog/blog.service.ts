import { Inject, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, PipelineStage, Types } from 'mongoose';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { AppError } from '../../common/errors/app-error';
import { isDuplicateKeyError } from '../../common/errors/mongo-errors';
import {
  PageMeta,
  PageQueryDto,
  Paginated,
  buildMeta,
  buildPage,
  pageQuery,
} from '../../common/pagination/pagination';
import {
  Comment,
  CommentDocument,
  Like,
  LikeDocument,
  MAX_IMAGES,
  Post,
  PostDocument,
  PostStatus,
} from '../../database/schemas/post.schema';
import { UserStatus } from '../../database/schemas/user.schema';
import { DELETED_USER } from '../users/user-profile';
import { extractPlainTextExcerpt, sanitizeBlogBody } from './blog-content';
import { CreateCommentDto, CreatePostDto, PostListQueryDto, UpdatePostDto } from './dto/post.dto';
import { MEDIA } from './ports/media.port';
import type { MediaPort, UploadedFileLike } from './ports/media.port';

export interface AuthorView {
  id: string;
  name: string;
}

export interface PostSummaryView {
  id: string;
  title: string;
  excerpt: string;
  tags: string[];
  images: string[];
  status: PostStatus;
  likeCount: number;
  commentCount: number;
  score: number;
  /** GEN-10: true only on the author's own list (`/posts/mine`); public lists never include hidden posts. */
  isHidden: boolean;
  author: AuthorView;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommentView {
  id: string;
  body: string;
  author: { id?: string; name: string };
  createdAt: Date;
  updatedAt: Date;
}

export interface PostDetailView extends PostSummaryView {
  body: string;
  /** GEN-05/BLG-05: the first page (10 oldest) of the post's visible comments. */
  comments: CommentView[];
  /** GEN-05: page meta for `comments`; the rest come from `GET /posts/:id/comments`. */
  commentsMeta: PageMeta;
  /** BLG-06: whether the authenticated viewer already likes this post (false for guests). */
  likedByViewer: boolean;
  itineraryId?: string | null;
}

export interface TagView {
  tag: string;
  postCount: number;
}

export interface PublicItineraryView {
  id: string;
  title: string;
  countries: string[];
  startDate: string;
  updatedAt?: Date;
}

export interface AuthorPageView {
  id: string;
  name: string;
  joinedAt: Date;
  posts: Paginated<PostSummaryView>;
  /** BLG-12: the author's public, visible itineraries (P8's ITN-20). */
  publicItineraries: Paginated<PublicItineraryView>;
}

export interface LikeResult {
  liked: boolean;
  likeCount: number;
}

/**
 * The blog: posts with drafts (BLG-01..04), tags (BLG-08), keyword search
 * ordered by the stored score (BLG-09), comments (BLG-05/07), likes (BLG-06),
 * the author page (BLG-12) and post images (BLG-10).
 */
@Injectable()
export class BlogService {
  constructor(
    @InjectModel(Post.name) private readonly posts: Model<PostDocument>,
    @InjectModel(Comment.name) private readonly comments: Model<CommentDocument>,
    @InjectModel(Like.name) private readonly likes: Model<LikeDocument>,
    @InjectConnection() private readonly connection: Connection,
    @Inject(MEDIA) private readonly media: MediaPort,
  ) {}

  // --- posts ---------------------------------------------------------------

  async create(authorId: string, dto: CreatePostDto): Promise<PostDetailView> {
    const body = sanitizeBlogBody(dto.body);
    if (!extractPlainTextExcerpt(body, 1)) {
      throw new AppError('VALIDATION_FAILED', 'The request is invalid.', [
        { field: 'body', issue: 'must contain visible text' },
      ]);
    }
    if (dto.itineraryId !== undefined) {
      await this.assertLinkableItinerary(dto.itineraryId, authorId);
    }
    const post = await this.posts.create({
      authorId: asObjectId(authorId),
      title: dto.title.trim(),
      body,
      tags: normaliseTags(dto.tags),
      images: [],
      ...(dto.itineraryId ? { itineraryId: asObjectId(dto.itineraryId) } : {}),
      status: dto.status ?? 'draft',
      likeCount: 0,
      commentCount: 0,
      score: 0,
      isHidden: false,
    });

    return this.detailFor(post, { viewerId: authorId });
  }

  /** BLG-02/BLG-09: published, visible posts of active authors. */
  listPublic(query: PostListQueryDto): Promise<Paginated<PostSummaryView>> {
    return this.search({ page: query.page, tag: query.tag, keyword: query.q });
  }

  /** BLG-03: the caller's own posts, drafts included. */
  async listMine(authorId: string, page?: number): Promise<Paginated<PostSummaryView>> {
    const window = pageQuery({ page });
    const filter = { authorId: asObjectId(authorId) };
    const [total, rows] = await Promise.all([
      this.posts.countDocuments(filter),
      this.posts
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(window.skip)
        .limit(window.limit),
    ]);

    const authors = await this.authorsByIds(rows.map((post) => String(post.authorId)));
    return {
      data: rows.map((post) => this.summaryOf(post, authors.get(String(post.authorId)))),
      meta: buildMeta(total, window.page),
    };
  }

  /**
   * BLG-02/BLG-03/GEN-10: a published post is public. A draft or hidden post is
   * still readable by its author and by an admin; hidden comments stay visible
   * only to their own author and admins (GEN-10).
   */
  async getPublic(id: string, viewer?: AuthContext): Promise<PostDetailView> {
    const post = await this.loadVisiblePost(id, viewer);

    return this.detailFor(post, {
      includeHidden: viewer?.role === 'admin',
      viewerId: viewer?.userId,
      viewerRole: viewer?.role,
    });
  }

  /**
   * GEN-05/BLG-05: one fixed page (10) of a post's comments, oldest first. The
   * post-visibility gate and the hidden-comment rule match the post detail
   * exactly, so a comment list never shows more than the detail would.
   */
  async listComments(
    id: string,
    page: number | undefined,
    viewer?: AuthContext,
  ): Promise<Paginated<CommentView>> {
    const post = await this.loadVisiblePost(id, viewer);
    const filter = this.commentFilter(post, viewer?.role === 'admin', viewer?.userId);
    const window = pageQuery({ page });

    const [total, rows] = await Promise.all([
      this.comments.countDocuments(filter),
      this.comments
        .find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .skip(window.skip)
        .limit(window.limit)
        .lean<RawCommentRow[]>(),
    ]);

    const authors = await this.authorsByIds(rows.map((row) => String(row.authorId)));
    return buildPage(
      rows.map((row) => this.commentRow(row, authors)),
      total,
      window.page,
    );
  }

  /**
   * BLG-02/BLG-03/GEN-10: the one post-visibility gate, shared by the detail and
   * the comment list. Published and visible is public; a draft or hidden post is
   * readable only by its author and by an admin.
   */
  private async loadVisiblePost(id: string, viewer?: AuthContext): Promise<PostDocument> {
    const post = await this.posts.findById(asObjectId(id));
    if (!post) throw notFound();

    const privileged =
      viewer !== undefined &&
      (viewer.role === 'admin' || String(post.authorId) === viewer.userId);
    if (!privileged) {
      if (post.status !== 'published' || post.isHidden) throw notFound();

      const author = await this.connection
        .collection<{ _id: Types.ObjectId; status: UserStatus }>('users')
        .findOne({ _id: post.authorId }, { projection: { status: 1 } });
      if (!author || author.status === 'deactivated') throw notFound();
    }

    return post;
  }

  /** GEN-10: hidden comments stay visible only to their own author and admins. */
  private commentFilter(
    post: PostDocument,
    includeHidden: boolean,
    viewerId?: string,
  ): Record<string, unknown> {
    const filter: Record<string, unknown> = { postId: post._id };
    if (!includeHidden) {
      filter.$or = viewerId
        ? [{ isHidden: { $ne: true } }, { authorId: asObjectId(viewerId) }]
        : [{ isHidden: { $ne: true } }];
    }
    return filter;
  }

  /** BLG-06: whether `viewerId` already likes this post (guests never do). */
  private async hasLiked(postId: PostDocument['_id'], viewerId?: string): Promise<boolean> {
    if (!viewerId || !Types.ObjectId.isValid(viewerId)) return false;
    const found = await this.likes.exists({ postId, userId: asObjectId(viewerId) });
    return found !== null;
  }

  private commentRow(
    comment: RawCommentRow,
    authors: Map<string, AuthorView>,
  ): CommentView {
    return {
      id: String(comment._id),
      body: comment.body,
      author: publicAuthor(authors.get(String(comment.authorId))),
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
    };
  }

  /** BLG-04/BLG-08: the author edits their own post. */
  async update(authorId: string, id: string, dto: UpdatePostDto): Promise<PostDetailView> {
    const post = await this.requireOwnedPost(authorId, id);

    if (dto.title !== undefined) post.title = dto.title.trim();
    if (dto.body !== undefined) {
      const body = sanitizeBlogBody(dto.body);
      if (!extractPlainTextExcerpt(body, 1)) {
        throw new AppError('VALIDATION_FAILED', 'The request is invalid.', [
          { field: 'body', issue: 'must contain visible text' },
        ]);
      }
      post.body = body;
    }
    if (dto.tags !== undefined) post.tags = normaliseTags(dto.tags);
    if (dto.status !== undefined) post.status = dto.status;
    if (dto.itineraryId === null) {
      post.itineraryId = undefined;
    } else if (dto.itineraryId !== undefined) {
      await this.assertLinkableItinerary(dto.itineraryId, authorId);
      post.itineraryId = asObjectId(dto.itineraryId);
    }
    await post.save();

    return this.detailFor(post, { viewerId: authorId });
  }

  /** BLG-13: attach or detach a linkable itinerary on your own post. */
  async attachItinerary(
    authorId: string,
    id: string,
    itineraryId: string | null,
  ): Promise<PostDetailView> {
    const post = await this.requireOwnedPost(authorId, id);
    if (itineraryId === null) {
      post.itineraryId = undefined;
    } else {
      await this.assertLinkableItinerary(itineraryId, authorId);
      post.itineraryId = asObjectId(itineraryId);
    }
    await post.save();

    return this.detailFor(post, { viewerId: authorId });
  }

  private async assertLinkableItinerary(itineraryId: string, authorId: string): Promise<void> {
    const found = await this.connection.collection('itineraries').findOne(
      {
        _id: asObjectId(itineraryId),
        isHidden: { $ne: true },
        $or: [{ userId: asObjectId(authorId) }, { visibility: 'public' }],
      },
      { projection: { _id: 1, userId: 1 } },
    );
    if (!found) {
      throw new AppError('NOT_FOUND', 'Itinerary not found.');
    }
    if (String(found.userId) !== authorId) {
      const owner = await this.connection
        .collection<{ status?: UserStatus }>('users')
        .findOne({ _id: found.userId }, { projection: { status: 1 } });
      if (!owner || owner.status === 'deactivated') {
        throw new AppError('NOT_FOUND', 'Itinerary not found.');
      }
    }
  }

  /** BLG-04: the author deletes their own post and everything attached to it. */
  async remove(authorId: string, id: string): Promise<void> {
    const deleted = await this.posts.findOneAndDelete({
      _id: asObjectId(id),
      authorId: asObjectId(authorId),
    });
    if (!deleted) throw notFound();

    await Promise.all([
      this.comments.deleteMany({ postId: deleted._id }),
      this.likes.deleteMany({ postId: deleted._id }),
      ...(deleted.images ?? []).map((url) =>
        this.media.remove(String(deleted._id), url).catch(() => undefined),
      ),
    ]);
  }

  // --- comments ------------------------------------------------------------

  /** BLG-05: only a published, visible post accepts comments; order is time. */
  async addComment(userId: string, postId: string, dto: CreateCommentDto): Promise<CommentView> {
    const post = await this.requirePublicPost(postId);

    const comment = await this.comments.create({
      postId: post._id,
      authorId: asObjectId(userId),
      body: dto.body.trim(),
      isHidden: false,
    });
    await this.posts.updateOne({ _id: post._id }, { $inc: { commentCount: 1, score: 1 } });

    const author = await this.authorOf(userId);
    return commentView(comment, author);
  }

  /** BLG-07: only the comment's author edits it. */
  async updateComment(userId: string, commentId: string, dto: CreateCommentDto): Promise<CommentView> {
    const comment = await this.comments.findOneAndUpdate(
      { _id: asObjectId(commentId), authorId: asObjectId(userId) },
      { $set: { body: dto.body.trim() } },
      { new: true },
    );
    if (!comment) throw notFound();

    return commentView(comment, await this.authorOf(userId));
  }

  /** BLG-07: deleting a comment takes it off the post's counters when visible. */
  async removeComment(userId: string, commentId: string): Promise<void> {
    const deleted = await this.comments.findOneAndDelete({
      _id: asObjectId(commentId),
      authorId: asObjectId(userId),
    });
    if (!deleted) throw notFound();

    if (!deleted.isHidden) {
      await this.posts.updateOne(
        { _id: deleted.postId, commentCount: { $gt: 0 } },
        { $inc: { commentCount: -1, score: -1 } },
      );
    }
  }

  // --- likes (BLG-06) ------------------------------------------------------

  async like(userId: string, postId: string): Promise<LikeResult> {
    const post = await this.requirePublicPost(postId);

    try {
      await this.likes.create({ postId: post._id, userId: asObjectId(userId) });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError('DUPLICATE', 'You already like this post.');
      }
      throw error;
    }

    const updated = await this.posts.findOneAndUpdate(
      { _id: post._id },
      { $inc: { likeCount: 1, score: 1 } },
      { new: true },
    );
    if (!updated) throw notFound();
    return { liked: true, likeCount: updated.likeCount };
  }

  async unlike(userId: string, postId: string): Promise<LikeResult> {
    const post = await this.requirePublicPost(postId);
    const removed = await this.likes.deleteOne({ postId: post._id, userId: asObjectId(userId) });
    if (removed.deletedCount === 0) {
      throw new AppError('NOT_FOUND', 'You have not liked this post.');
    }

    const updated = await this.posts.findOneAndUpdate(
      { _id: post._id, likeCount: { $gt: 0 } },
      { $inc: { likeCount: -1, score: -1 } },
      { new: true },
    );
    if (!updated) throw notFound();
    return { liked: false, likeCount: updated.likeCount };
  }

  // --- tags and authors ----------------------------------------------------

  /** BLG-08: every tag on a visible published post, most used first. */
  async listTags(page?: number): Promise<Paginated<TagView>> {
    const window = pageQuery({ page });
    const [row] = await this.posts.aggregate<{
      data: { tag: string; postCount: number }[];
      total: { value: number }[];
    }>([
      { $match: { status: 'published', isHidden: { $ne: true } } },
      ...this.activeAuthorStages(),
      { $unwind: '$tags' },
      { $group: { _id: '$tags', postCount: { $sum: 1 } } },
      { $sort: { postCount: -1, _id: 1 } },
      {
        $facet: {
          data: [
            { $skip: window.skip },
            { $limit: window.limit },
            { $project: { _id: 0, tag: '$_id', postCount: 1 } },
          ],
          total: [{ $count: 'value' }],
        },
      },
    ]);

    const data = (row?.data ?? []).map(({ tag, postCount }) => ({ tag, postCount }));
    return { data, meta: buildMeta(row?.total[0]?.value ?? 0, window.page) };
  }

  /** BLG-12: the public author page, including the author's public itineraries. */
  async authorPage(authorId: string, query: PageQueryDto): Promise<AuthorPageView> {
    const user = await this.connection
      .collection<{ _id: Types.ObjectId; name: string; status: UserStatus; createdAt: Date }>('users')
      .findOne({ _id: asObjectId(authorId) }, { projection: { name: 1, status: 1, createdAt: 1 } });
    if (!user || user.status === 'deactivated') throw notFound();

    const posts = await this.search({ page: query.page, authorId });

    // P8 owns the itineraries collection; this is a read-only public projection.
    const window = pageQuery({ page: query.page });
    const filter = { userId: asObjectId(authorId), visibility: 'public', isHidden: false };
    const [total, rows] = await Promise.all([
      this.connection.collection('itineraries').countDocuments(filter),
      this.connection
        .collection<RawItineraryRow>('itineraries')
        .find(filter, { projection: { title: 1, countries: 1, startDate: 1, updatedAt: 1 } })
        .sort({ updatedAt: -1, _id: 1 })
        .skip(window.skip)
        .limit(window.limit)
        .toArray(),
    ]);
    const publicItineraries: Paginated<PublicItineraryView> = {
      data: rows.map((row) => ({
        id: String(row._id),
        title: row.title,
        countries: row.countries ?? [],
        startDate: row.startDate,
        ...(row.updatedAt ? { updatedAt: row.updatedAt } : {}),
      })),
      meta: buildMeta(total, window.page),
    };

    return {
      id: String(user._id),
      name: user.name,
      joinedAt: safeDate(user.createdAt),
      posts,
      publicItineraries,
    };
  }

  // --- images (BLG-10) -----------------------------------------------------

  async addImage(
    authorId: string,
    postId: string,
    file: UploadedFileLike | undefined,
  ): Promise<{ url: string; imageId: string; id?: string; mime: string; sizeBytes: number; images: string[] }> {
    if (!file) {
      throw new AppError('VALIDATION_FAILED', 'Attach the image in a multipart field named “file”.', [
        { field: 'file', issue: 'is required' },
      ]);
    }

    const post = await this.requireOwnedPost(authorId, postId);
    const stored = await this.media.store(String(post._id), file);

    // Two uploads can pass the count check above together; the guarded push is
    // the tiebreaker, and the loser deletes the bytes it just wrote.
    const updated = await this.posts.findOneAndUpdate(
      {
        _id: post._id,
        $expr: { $lt: [{ $size: { $ifNull: ['$images', []] } }, MAX_IMAGES] },
      },
      { $push: { images: stored.url } },
      { new: true },
    );
    if (!updated) {
      await this.media.remove(String(post._id), stored.url).catch(() => undefined);
      throw new AppError(
        'UPLOAD_REJECTED',
        `A post can have at most ${MAX_IMAGES} images.`,
        [{ field: 'file', issue: `at most ${MAX_IMAGES} per post`, limit: MAX_IMAGES }],
      );
    }

    return { ...stored, imageId: urlBasename(stored.url), images: updated.images };
  }

  /** `imageId` may be the stored URL, its filename basename, or its Media `_id`. */
  async removeImage(authorId: string, postId: string, imageId: string): Promise<{ images: string[] }> {
    const post = await this.requireOwnedPost(authorId, postId);
    const targetUrl = await this.resolvePostImageUrl(post, imageId);
    if (!targetUrl) throw notFound();

    const updated = await this.posts.findOneAndUpdate(
      { _id: post._id, images: targetUrl },
      { $pull: { images: targetUrl } },
      { new: true },
    );
    if (!updated) throw notFound();

    // Row and file are best-effort: a URL seeded before P2's media lane has no row.
    await this.media.remove(String(post._id), targetUrl).catch(() => undefined);
    return { images: updated.images };
  }

  // --- internals -----------------------------------------------------------

  /**
   * The one public list query: no drafts, no hidden posts, no deactivated
   * authors; optional tag, keyword and author filters; score then newest.
   */
  private async search(input: {
    page?: number;
    tag?: string;
    keyword?: string;
    authorId?: string;
  }): Promise<Paginated<PostSummaryView>> {
    const window = pageQuery({ page: input.page });
    const match: Record<string, unknown> = { status: 'published', isHidden: { $ne: true } };
    if (input.tag) {
      match.tags = { $regex: `^${escapeRegex(input.tag)}$`, $options: 'i' };
    }
    if (input.authorId) match.authorId = asObjectId(input.authorId);

    const keyword = input.keyword?.trim();
    const keywordMatch = keyword
      ? {
          $or: [
            { title: { $regex: escapeRegex(keyword), $options: 'i' } },
            { tags: { $regex: escapeRegex(keyword), $options: 'i' } },
            { 'author.name': { $regex: escapeRegex(keyword), $options: 'i' } },
          ],
        }
      : null;

    const [row] = await this.posts.aggregate<{
      data: RawPostRow[];
      total: { value: number }[];
    }>([
      { $match: match },
      ...this.activeAuthorStages(),
      ...(keywordMatch ? [{ $match: keywordMatch }] : []),
      { $sort: { score: -1, createdAt: -1 } },
      {
        $project: {
          title: 1,
          tags: 1,
          images: 1,
          status: 1,
          likeCount: 1,
          commentCount: 1,
          score: 1,
          createdAt: 1,
          updatedAt: 1,
          body: 1,
          author: 1,
        },
      },
      {
        $facet: {
          data: [{ $skip: window.skip }, { $limit: window.limit }],
          total: [{ $count: 'value' }],
        },
      },
    ]);

    const data = (row?.data ?? []).map((post) => rawSummary(post));
    return { data, meta: buildMeta(row?.total[0]?.value ?? 0, window.page) };
  }

  /** Joins the author and drops the rows whose author is deactivated (ACC-12). */
  private activeAuthorStages(): PipelineStage[] {
    return [
      {
        $lookup: {
          from: 'users',
          localField: 'authorId',
          foreignField: '_id',
          as: 'authorRows',
          pipeline: [{ $project: { name: 1, status: 1 } }],
        },
      },
      { $set: { author: { $arrayElemAt: ['$authorRows', 0] } } },
      { $match: { 'author.status': { $ne: 'deactivated' }, author: { $ne: null } } },
      { $unset: 'authorRows' },
    ];
  }

  private async detailFor(
    post: PostDocument,
    options: boolean | { includeHidden?: boolean; viewerId?: string; viewerRole?: string } = false,
  ): Promise<PostDetailView> {
    const includeHidden = typeof options === 'boolean' ? options : (options.includeHidden ?? false);
    const viewerId = typeof options === 'boolean' ? undefined : options.viewerId;
    const viewerRole = typeof options === 'boolean' ? undefined : options.viewerRole;
    const filter = this.commentFilter(post, includeHidden, viewerId);
    const window = pageQuery({ page: 1 });
    const author = await this.authorOf(post.authorId);

    // GEN-05: only the first page (10 oldest) is inlined; the rest is paged.
    const [total, comments] = await Promise.all([
      this.comments.countDocuments(filter),
      this.comments
        .find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .skip(window.skip)
        .limit(window.limit)
        .lean<RawCommentRow[]>(),
    ]);

    const [authors, itineraryId, likedByViewer] = await Promise.all([
      this.authorsByIds(comments.map((comment) => String(comment.authorId))),
      this.visibleItineraryId(post.itineraryId, viewerId, viewerRole),
      this.hasLiked(post._id, viewerId),
    ]);

    return {
      ...this.summaryOf(post, author),
      body: post.body,
      comments: comments.map((comment) => this.commentRow(comment, authors)),
      commentsMeta: buildMeta(total, window.page),
      likedByViewer,
      itineraryId,
    };
  }

  private async resolvePostImageUrl(post: PostDocument, imageId: string): Promise<string | null> {
    const images = post.images ?? [];
    if (images.includes(imageId)) return imageId;
    const byBasename = images.find((url) => urlBasename(url) === imageId);
    if (byBasename) return byBasename;
    if (Types.ObjectId.isValid(imageId) && this.media.resolveUrl) {
      const resolved = await this.media.resolveUrl(String(post._id), imageId);
      if (resolved && images.includes(resolved)) return resolved;
    }
    return null;
  }

  private async visibleItineraryId(
    itineraryId: Types.ObjectId | undefined,
    viewerId?: string,
    viewerRole?: string,
  ): Promise<string | null> {
    if (!itineraryId) return null;
    const found = await this.connection
      .collection<{ _id: Types.ObjectId; userId: Types.ObjectId; visibility: string; isHidden?: boolean }>(
        'itineraries',
      )
      .findOne({ _id: itineraryId }, { projection: { _id: 1, userId: 1, visibility: 1, isHidden: 1 } });
    if (!found) return null;
    if (viewerRole === 'admin' || (viewerId && String(found.userId) === viewerId)) {
      return String(found._id);
    }
    if (found.isHidden || found.visibility !== 'public') return null;
    const owner = await this.connection
      .collection<{ status?: UserStatus }>('users')
      .findOne({ _id: found.userId }, { projection: { status: 1 } });
    if (!owner || owner.status === 'deactivated') return null;
    return String(found._id);
  }

  private summaryOf(post: PostDocument, author: AuthorView | undefined): PostSummaryView {
    return {
      id: String(post._id),
      title: post.title,
      excerpt: extractPlainTextExcerpt(post.body, 200),
      tags: post.tags ?? [],
      images: post.images ?? [],
      status: post.status,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      score: post.score,
      isHidden: post.isHidden === true,
      author: author ?? { id: String(post.authorId), name: DELETED_USER },
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    };
  }

  private async requireOwnedPost(authorId: string, id: string): Promise<PostDocument> {
    const post = await this.posts.findOne({ _id: asObjectId(id), authorId: asObjectId(authorId) });
    if (!post) throw notFound();
    return post;
  }

  private async requirePublicPost(id: string): Promise<PostDocument> {
    const post = await this.posts.findOne({
      _id: asObjectId(id),
      status: 'published',
      isHidden: { $ne: true },
    });
    if (!post) throw notFound();

    const author = await this.connection
      .collection<{ _id: Types.ObjectId; status: UserStatus }>('users')
      .findOne({ _id: post.authorId }, { projection: { status: 1 } });
    if (!author || author.status === 'deactivated') throw notFound();
    return post;
  }

  private async authorOf(userId: string | Types.ObjectId): Promise<AuthorView | undefined> {
    const authors = await this.authorsByIds([String(userId)]);
    return authors.get(String(userId));
  }

  /** One query for a page's authors; deactivated accounts are omitted. */
  private async authorsByIds(ids: string[]): Promise<Map<string, AuthorView>> {
    const unique = [...new Set(ids)].filter((id) => Types.ObjectId.isValid(id));
    if (unique.length === 0) return new Map();

    const rows = await this.connection
      .collection<{ _id: Types.ObjectId; name: string }>('users')
      .find(
        { _id: { $in: unique.map((id) => new Types.ObjectId(id)) }, status: { $ne: 'deactivated' } },
        { projection: { name: 1 } },
      )
      .toArray();

    return new Map(rows.map((row) => [String(row._id), { id: String(row._id), name: row.name }]));
  }
}

interface RawPostRow {
  _id: Types.ObjectId;
  title: string;
  tags?: string[];
  images?: string[];
  status: PostStatus;
  likeCount: number;
  commentCount: number;
  score: number;
  createdAt: Date;
  updatedAt: Date;
  body: string;
  author: { _id: Types.ObjectId; name: string };
}

interface RawCommentRow {
  _id: Types.ObjectId;
  postId: Types.ObjectId;
  authorId: Types.ObjectId;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

interface RawItineraryRow {
  _id: Types.ObjectId;
  title: string;
  countries?: string[];
  startDate: string;
  updatedAt?: Date;
}

function rawSummary(post: RawPostRow): PostSummaryView {
  return {
    id: String(post._id),
    title: post.title,
    excerpt: extractPlainTextExcerpt(post.body, 200),
    tags: post.tags ?? [],
    images: post.images ?? [],
    status: post.status,
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    score: post.score,
    // The public search pipeline already excludes hidden posts.
    isHidden: false,
    author: { id: String(post.author._id), name: post.author.name },
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };
}

function commentView(comment: CommentDocument, author: AuthorView | undefined): CommentView {
  return {
    id: String(comment._id),
    body: comment.body,
    author: publicAuthor(author),
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

function publicAuthor(author: AuthorView | undefined): { id?: string; name: string } {
  return author ? { id: author.id, name: author.name } : { name: DELETED_USER };
}

/** Trims, drops blanks, lowercases and de-duplicates tags. */
export function normaliseTags(tags: string[] | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags ?? []) {
    const tag = raw.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  return result;
}

/** Raw-seeded or legacy authors may lack createdAt; never emit an invalid date. */
function safeDate(value: unknown): Date {
  const date = value instanceof Date ? value : new Date(value as string);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function asObjectId(id: string | Types.ObjectId): Types.ObjectId {
  if (id instanceof Types.ObjectId) return id;
  if (!Types.ObjectId.isValid(id)) throw notFound();
  return new Types.ObjectId(id);
}

function notFound(): AppError {
  return new AppError('NOT_FOUND', 'Nothing here matches that id.');
}

function urlBasename(url: string): string {
  try {
    const pathname = new URL(url, 'http://localhost').pathname;
    const segments = pathname.split('/').filter(Boolean);
    return segments[segments.length - 1] ?? url;
  } catch {
    return url;
  }
}
