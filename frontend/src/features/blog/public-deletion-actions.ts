'use client';

import type { ApiErrorEnvelope } from '@/lib/api/types';
import type { PostDetail } from './detail-types';
import { blogRequest, deletePost } from './post-actions';
import { revalidateBlogPost } from './post-revalidation';

const objectId = /^[0-9a-f]{24}$/i;

function notFound(message: string): ApiErrorEnvelope {
  return { statusCode: 404, error: 'NOT_FOUND', message, details: [] };
}

export async function deletePublishedPost(postId: string): Promise<ApiErrorEnvelope | null> {
  if (!objectId.test(postId)) return notFound('Post not found.');
  const result = await deletePost(postId);
  return result.ok ? null : result.error;
}

export async function deletePublishedComment(
  postId: string,
  commentId: string,
): Promise<ApiErrorEnvelope | null> {
  if (!objectId.test(postId) || !objectId.test(commentId)) return notFound('Comment not found.');

  // Nest enforces ownership. Its DELETE response omits the parent ID, so check membership first.
  const post = await blogRequest<Pick<PostDetail, 'comments'>>(`/api/posts/${postId}`, {
    cache: 'no-store',
  });
  if (!post.ok) return post.error;
  if (!post.data.comments.some((item) => item.id === commentId.toLowerCase()))
    return notFound('Comment not found.');

  const deletion = await blogRequest(`/api/comments/${commentId}`, { method: 'DELETE' });
  if (!deletion.ok) return deletion.error;
  await revalidateBlogPost(postId, { kind: 'comment-deleted', commentId }).catch(() => false);
  return null;
}
