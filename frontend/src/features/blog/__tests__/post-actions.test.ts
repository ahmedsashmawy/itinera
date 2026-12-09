import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deletePost, refreshPostPhotos, savePost, savePostItinerary } from '../post-actions';
import { revalidateBlogPost } from '../post-revalidation';

vi.mock('../post-revalidation', () => ({ revalidateBlogPost: vi.fn() }));
const fetchMock = vi.fn<typeof fetch>();
const invalidate = vi.mocked(revalidateBlogPost);
const id = 'a'.repeat(24);
const itineraryId = 'b'.repeat(24);
const input = {
  title: 'A morning in Cairo',
  body: 'Walk to the market.',
  tags: ['cairo'],
  status: 'draft' as const,
};
const expired = {
  statusCode: 401,
  error: 'AUTH_REQUIRED',
  message: 'Please sign in.',
  details: [],
};

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  invalidate.mockResolvedValue(true);
});
afterEach(() => vi.unstubAllGlobals());

describe('browser authoring mutations', () => {
  it('refreshes an expired access cookie and retries the same draft once through the shared browser transport', async () => {
    fetchMock
      .mockResolvedValueOnce(json(expired, 401))
      .mockResolvedValueOnce(json({}))
      .mockResolvedValueOnce(json({ id }, 201));
    await expect(savePost(null, input)).resolves.toEqual({ ok: true, data: { id } });
    const create = expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(input),
      credentials: 'include',
    });
    expect(fetchMock.mock.calls).toEqual([
      ['/api/posts', create],
      ['/api/auth/refresh', { method: 'POST', credentials: 'include' }],
      ['/api/posts', create],
    ]);
    expect(invalidate).toHaveBeenCalledExactlyOnceWith(id, { kind: 'saved' });
  });

  it('returns the exhausted 401 to the form when refresh cannot restore its session', async () => {
    fetchMock.mockResolvedValueOnce(json(expired, 401)).mockResolvedValueOnce(json(expired, 401));
    await expect(savePost(id, input)).resolves.toEqual({ ok: false, error: expired });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('keeps validation details for inline errors without cache invalidation', async () => {
    const error = {
      statusCode: 400,
      error: 'VALIDATION_FAILED',
      message: 'Validation failed.',
      details: [{ field: 'body', issue: 'Required' }],
    };
    fetchMock.mockResolvedValueOnce(json(error, 400));
    await expect(savePost(id, input)).resolves.toEqual({ ok: false, error });
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/posts/${id}`,
      expect.objectContaining({ method: 'PATCH' }),
    );
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('includes the chosen itinerary on create and keeps later text edits independent', async () => {
    fetchMock.mockResolvedValueOnce(json({ id })).mockResolvedValueOnce(json({ id }));
    await savePost(null, input, itineraryId);
    await savePost(id, input, itineraryId);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/posts',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ ...input, itineraryId }) }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `/api/posts/${id}`,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify(input) }),
    );
  });

  it.each([itineraryId, null])('saves the attachment change to %s', async (choice) => {
    fetchMock.mockResolvedValueOnce(json({ itineraryId: choice }));
    await expect(savePostItinerary(id, choice)).resolves.toEqual({
      ok: true,
      data: { itineraryId: choice },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/posts/${id}/itinerary`,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ itineraryId: choice }) }),
    );
    expect(invalidate).toHaveBeenCalledExactlyOnceWith(id, { kind: 'saved' });
  });

  it('returns a missing itinerary without invalidating the post', async () => {
    const error = {
      statusCode: 404,
      error: 'NOT_FOUND',
      message: 'Itinerary not found.',
      details: [],
    };
    fetchMock.mockResolvedValueOnce(json(error, 404));
    await expect(savePostItinerary(id, itineraryId)).resolves.toEqual({ ok: false, error });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('keeps committed creates, attachments and deletes successful when cache refresh fails', async () => {
    invalidate.mockRejectedValue(new Error('Cache unavailable'));
    fetchMock
      .mockResolvedValueOnce(json({ id }, 201))
      .mockResolvedValueOnce(json({ itineraryId }))
      .mockResolvedValueOnce(json({ success: true }));
    await expect(savePost(null, input)).resolves.toEqual({ ok: true, data: { id } });
    await expect(savePostItinerary(id, itineraryId)).resolves.toEqual({
      ok: true,
      data: { itineraryId },
    });
    await expect(deletePost(id)).resolves.toEqual({ ok: true, data: null });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(invalidate).toHaveBeenLastCalledWith(id, { kind: 'deleted' });
  });

  it('lets an already-completed photo change report a delayed gallery refresh separately', async () => {
    invalidate.mockResolvedValueOnce(false);
    await expect(refreshPostPhotos(id)).rejects.toThrow('gallery could not be refreshed');
    expect(invalidate).toHaveBeenCalledExactlyOnceWith(id, { kind: 'saved' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects invalid identifiers before dispatch', async () => {
    await expect(savePost(null, input, 'invalid')).rejects.toThrow('Invalid itinerary identifier');
    await expect(savePostItinerary(id, 'invalid')).rejects.toThrow('Invalid itinerary identifier');
    await expect(deletePost('../mine')).rejects.toThrow('Invalid post identifier');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
  });
});
