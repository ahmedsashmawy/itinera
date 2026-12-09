'use client';

import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type ApiErrorEnvelope } from '@/lib/api/types';
import type { EditablePost, PostFields } from './authoring-types';
import { revalidateBlogPost } from './post-revalidation';

type MutationResult<T> = { ok: true; data: T } | { ok: false; error: ApiErrorEnvelope };

export async function blogRequest<T>(path: string, init: RequestInit): Promise<MutationResult<T>> {
  try {
    return { ok: true, data: await apiFetch<T>(path, init) };
  } catch (error) {
    if (!(error instanceof ApiRequestError)) throw error;
    return {
      ok: false,
      error: {
        statusCode: error.status,
        error: error.code,
        message: error.message,
        details: error.details,
      },
    };
  }
}

function validId(id: string, resource = 'post') {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw new Error(`Invalid ${resource} identifier.`);
}

export async function savePost(
  id: string | null,
  { title, body, tags, status }: PostFields,
  createItineraryId: string | null = null,
): Promise<MutationResult<{ id: string }>> {
  if (id !== null) validId(id);
  if (id === null && createItineraryId !== null) validId(createItineraryId, 'itinerary');
  const result = await blogRequest<Pick<EditablePost, 'id'>>(
    id ? `/api/posts/${id}` : '/api/posts',
    {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify({
        title,
        body,
        tags,
        status,
        ...(id === null && createItineraryId !== null ? { itineraryId: createItineraryId } : {}),
      }),
    },
  );
  if (!result.ok) return result;
  const postId = result.data.id;
  // The backend has committed the write. A delayed public cache refresh must not prompt a second create.
  await revalidateBlogPost(postId, { kind: 'saved' }).catch(() => false);
  return { ok: true, data: { id: postId } };
}

export async function savePostItinerary(
  id: string,
  itineraryId: string | null,
): Promise<MutationResult<{ itineraryId: string | null }>> {
  validId(id);
  if (itineraryId !== null) validId(itineraryId, 'itinerary');
  const result = await blogRequest<Pick<EditablePost, 'itineraryId'>>(
    `/api/posts/${id}/itinerary`,
    {
      method: 'PATCH',
      body: JSON.stringify({ itineraryId }),
    },
  );
  if (!result.ok) return result;
  await revalidateBlogPost(id, { kind: 'saved' }).catch(() => false);
  return { ok: true, data: { itineraryId: result.data.itineraryId } };
}

export async function deletePost(id: string): Promise<MutationResult<null>> {
  validId(id);
  const result = await blogRequest(`/api/posts/${id}`, { method: 'DELETE' });
  if (!result.ok) return result;
  await revalidateBlogPost(id, { kind: 'deleted' }).catch(() => false);
  return { ok: true, data: null };
}

export async function refreshPostPhotos(id: string): Promise<void> {
  validId(id);
  if (!(await revalidateBlogPost(id, { kind: 'saved' }))) {
    throw new Error('The public gallery could not be refreshed.');
  }
}
