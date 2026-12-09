'use server';

import { revalidatePath } from 'next/cache';
import { serverApiFetch } from '@/lib/api/server';
import type { ApiErrorEnvelope } from '@/lib/api/types';
import { requireBlogAuthor } from './author-session';
import type { EditablePost, PostFields } from './authoring-types';

type MutationResult<T> = { ok: true; data: T } | { ok: false; error: ApiErrorEnvelope };

function invalidatePost(id: string, authorId: string) {
  revalidatePath(`/blog/${id}`);
  revalidatePath(`/authors/${authorId}`);
  revalidatePath('/blog/mine');
}

function validId(id: string, resource = 'post') {
  if (!/^[0-9a-f]{24}$/.test(id)) throw new Error(`Invalid ${resource} identifier.`);
}

export async function savePost(
  id: string | null,
  { title, body, tags, status }: PostFields,
  createItineraryId: string | null = null,
): Promise<MutationResult<{ id: string }>> {
  if (id !== null) validId(id);
  if (id === null && createItineraryId !== null) validId(createItineraryId, 'itinerary');
  const author = await requireBlogAuthor(id ? `/blog/${id}/edit` : '/blog/new');
  const response = await serverApiFetch<EditablePost>(id ? `/api/posts/${id}` : '/api/posts', {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      body,
      tags,
      status,
      ...(id === null && createItineraryId !== null ? { itineraryId: createItineraryId } : {}),
    }),
  });
  if (response.error) return { ok: false, error: response.error };
  if (!response.data) throw new Error('Unable to save this post.');
  invalidatePost(response.data.id, author.id);
  return { ok: true, data: { id: response.data.id } };
}

export async function savePostItinerary(
  id: string,
  itineraryId: string | null,
): Promise<MutationResult<{ itineraryId: string | null }>> {
  validId(id);
  if (itineraryId !== null) validId(itineraryId, 'itinerary');
  const author = await requireBlogAuthor(`/blog/${id}/edit`);
  const response = await serverApiFetch<Pick<EditablePost, 'itineraryId'>>(
    `/api/posts/${id}/itinerary`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itineraryId }),
    },
  );
  if (response.error) return { ok: false, error: response.error };
  if (!response.data) throw new Error('Unable to save this itinerary.');
  invalidatePost(id, author.id);
  return { ok: true, data: { itineraryId: response.data.itineraryId } };
}

export async function deletePost(id: string): Promise<MutationResult<null>> {
  validId(id);
  const author = await requireBlogAuthor('/blog/mine');
  const response = await serverApiFetch(`/api/posts/${id}`, { method: 'DELETE' });
  if (response.error) return { ok: false, error: response.error };
  invalidatePost(id, author.id);
  return { ok: true, data: null };
}

// Uploads are owned by the shared browser uploader. Invalidate public pages only
// after verifying that the caller owns the edited post.
export async function refreshPostPhotos(id: string) {
  validId(id);
  const author = await requireBlogAuthor(`/blog/${id}/edit`);
  const result = await serverApiFetch<EditablePost>(`/api/posts/${id}`);
  if (result.ok && result.data?.author.id === author.id) invalidatePost(id, author.id);
}
