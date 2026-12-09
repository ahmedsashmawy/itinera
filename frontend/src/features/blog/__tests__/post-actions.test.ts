import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { serverApiFetch } from '@/lib/api/server';
import { deletePost, refreshPostPhotos, savePost, savePostItinerary } from '../post-actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/api/server', () => ({ serverApiFetch: vi.fn() }));
vi.mock('../author-session', () => ({ requireBlogAuthor: vi.fn(async () => ({ id: 'author' })) }));

const id = 'a'.repeat(24);
const itineraryId = 'b'.repeat(24);
const input = {
  title: 'A morning in Cairo',
  body: 'Walk to the market.',
  tags: ['cairo'],
  status: 'draft' as const,
};

describe('authoring mutations', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates drafts and refreshes the public detail and author page', async () => {
    vi.mocked(serverApiFetch).mockResolvedValue({ ok: true, status: 201, data: { id }, error: null });
    await expect(savePost(null, input)).resolves.toEqual({ ok: true, data: { id } });
    expect(serverApiFetch).toHaveBeenCalledWith(
      '/api/posts',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(input),
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith(`/blog/${id}`);
    expect(revalidatePath).toHaveBeenCalledWith('/authors/author');
  });

  it('edits the same post and returns backend validation errors for inline display', async () => {
    const error = {
      statusCode: 400,
      error: 'VALIDATION_FAILED',
      message: 'Validation failed.',
      details: [{ field: 'body', issue: 'Required' }],
    };
    vi.mocked(serverApiFetch).mockResolvedValue({ ok: false, status: 400, data: null, error });
    await expect(savePost(id, input)).resolves.toEqual({ ok: false, error });
    expect(serverApiFetch).toHaveBeenCalledWith(
      `/api/posts/${id}`,
      expect.objectContaining({ method: 'PATCH' }),
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('includes the selected itinerary on create and keeps later text edits independent', async () => {
    vi.mocked(serverApiFetch).mockResolvedValue({ ok: true, status: 200, data: { id }, error: null });
    await savePost(null, input, itineraryId);
    expect(serverApiFetch).toHaveBeenCalledWith(
      '/api/posts',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ ...input, itineraryId }) }),
    );
    await savePost(id, input, itineraryId);
    expect(serverApiFetch).toHaveBeenCalledWith(
      `/api/posts/${id}`,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify(input) }),
    );
  });

  it.each([itineraryId, null])('saves and revalidates a confirmed attachment change to %s', async (choice) => {
    vi.mocked(serverApiFetch).mockResolvedValue({
      ok: true, status: 200, data: { itineraryId: choice }, error: null,
    });
    await expect(savePostItinerary(id, choice)).resolves.toEqual({ ok: true, data: { itineraryId: choice } });
    expect(serverApiFetch).toHaveBeenCalledWith(
      `/api/posts/${id}/itinerary`,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ itineraryId: choice }) }),
    );
    expect(revalidatePath).toHaveBeenCalledWith(`/blog/${id}`);
    expect(revalidatePath).toHaveBeenCalledWith('/authors/author');
  });

  it('returns inaccessible itinerary or post errors without refreshing the public detail', async () => {
    const error = { statusCode: 404, error: 'NOT_FOUND', message: 'Itinerary not found.', details: [] };
    vi.mocked(serverApiFetch).mockResolvedValue({ ok: false, status: 404, data: null, error });
    await expect(savePostItinerary(id, itineraryId)).resolves.toEqual({ ok: false, error });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rejects invalid itinerary identifiers before creating or changing a post', async () => {
    await expect(savePost(null, input, 'invalid')).rejects.toThrow('Invalid itinerary identifier');
    await expect(savePostItinerary(id, 'invalid')).rejects.toThrow('Invalid itinerary identifier');
    expect(serverApiFetch).not.toHaveBeenCalled();
  });

  it('does not invalidate an unrelated public post on a photo callback', async () => {
    vi.mocked(serverApiFetch).mockResolvedValue({
      ok: true,
      status: 200,
      data: { author: { id: 'another-user' } },
      error: null,
    });
    await refreshPostPhotos(id);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rejects invalid post identifiers before dispatching a deletion', async () => {
    await expect(deletePost('../mine')).rejects.toThrow('Invalid post identifier');
    expect(serverApiFetch).not.toHaveBeenCalled();
  });
});
