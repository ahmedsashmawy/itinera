'use server';

import { revalidatePath } from 'next/cache';
import { publicIsrFetch, serverApiFetch } from '@/lib/api/server';
import { getBlogSession } from './author-session';
import type { EditablePost } from './authoring-types';
import type { AuthorShowcase, PostDetail } from './detail-types';

type Change = { kind: 'saved' | 'deleted' } | { kind: 'comment-deleted'; commentId: string };
const objectId = /^[0-9a-f]{24}$/i;

function refreshPostPages(postId: string, authorId: string) {
  revalidatePath(`/blog/${postId}`);
  revalidatePath(`/authors/${authorId}`);
  revalidatePath('/blog/mine');
}

async function refreshStaleAuthorCount(authorId: string, postId: string, liveCount: number) {
  if (!Number.isSafeInteger(liveCount) || liveCount < 0) return false;

  // Only page one is embedded in the author's ISR response. Use the same URL as
  // the page, since adding ?page=1 would read a different fetch-cache entry.
  const author = await publicIsrFetch<Pick<AuthorShowcase, 'id' | 'posts'>>(`/api/authors/${authorId}`);
  if (author?.id !== authorId) return false;
  const card = author.posts?.data?.find((item) => item.id === postId);
  if (!card || !Number.isSafeInteger(card.commentCount) || card.commentCount <= liveCount) return false;

  revalidatePath(`/authors/${authorId}`);
  return true;
}

// The caller supplies identifiers only. Cache paths and author identity come from verified data.
export async function revalidateBlogPost(postId: string, change: Change): Promise<boolean> {
  if (typeof postId !== 'string' || !objectId.test(postId)) return false;
  if (!change || !['saved', 'deleted', 'comment-deleted'].includes(change.kind)) return false;
  if (
    change.kind === 'comment-deleted' &&
    (typeof change.commentId !== 'string' || !objectId.test(change.commentId))
  ) {
    return false;
  }

  const session = await getBlogSession();
  if (
    !session.ok ||
    !session.data?.id ||
    !objectId.test(session.data.id) ||
    session.data.mustChangePassword
  )
    return false;
  const id = postId.toLowerCase();
  const path = `/api/posts/${id}`;

  if (change.kind === 'comment-deleted') {
    // A signed-in owner or admin may also see drafts/hidden posts. Read as a guest
    // without caching to establish that this parent is public and the comment is absent.
    const post = await publicIsrFetch<Pick<PostDetail, 'id' | 'author' | 'comments' | 'commentCount'>>(path, 0);
    if (post?.id !== id || !Array.isArray(post.comments)) return false;
    const authorId = post.author?.id;
    if (authorId !== undefined && !objectId.test(authorId)) return false;
    const commentId = change.commentId.toLowerCase();
    if (post.comments.some((comment) => comment.id === commentId)) return false;

    if (authorId !== session.data.id) {
      const snapshot = await publicIsrFetch<Pick<PostDetail, 'id' | 'comments'>>(path);
      if (snapshot && snapshot.id !== id) return false;
      const cachedComment = snapshot?.comments?.find((comment) => comment.id === commentId);
      if (!cachedComment) {
        // A new comment can reach the author's listing before it ever reaches the cached story.
        return authorId ? refreshStaleAuthorCount(authorId, id, post.commentCount) : false;
      }
      if (cachedComment.author?.id !== session.data.id) return false;
    }
    if (authorId) refreshPostPages(id, authorId);
    else revalidatePath(`/blog/${id}`);
    return true;
  }

  const post = await serverApiFetch<Pick<EditablePost, 'id' | 'author'>>(path);
  if (change.kind === 'deleted') {
    // A failed lookup (e.g. a transient 503) does not establish deletion.
    if (post.status !== 404) return false;
  } else if (!post.ok || post.data?.id !== id || post.data.author?.id !== session.data.id) {
    return false;
  }
  refreshPostPages(id, session.data.id);
  return true;
}
