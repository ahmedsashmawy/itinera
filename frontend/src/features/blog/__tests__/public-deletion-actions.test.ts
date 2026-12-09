import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { publicIsrFetch, serverApiFetch } from '@/lib/api/server';
import { revalidateBlogPost } from '../post-revalidation';
import { deletePublishedComment, deletePublishedPost } from '../public-deletion-actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/api/server', () => ({ serverApiFetch: vi.fn(), publicIsrFetch: vi.fn() }));
const request = vi.mocked(serverApiFetch);
const publicGet = vi.mocked(publicIsrFetch);
const browser = vi.fn<typeof fetch>();
const id = '64fbba1f1d8ed9a0d39ed421';
const commentId = '64fbba1f1d8ed9a0d39ed422';
const postAuthorId = '64fbba1f1d8ed9a0d39ed424';
const user = { id: '64fbba1f1d8ed9a0d39ed423', mustChangePassword: false };
const notFound = { statusCode: 404, error: 'NOT_FOUND', message: 'Not found.', details: [] };
const absent = { ok: false, data: null, status: 404, error: notFound };
function success<T>(data: T) {
  return { ok: true, status: 200, data, error: null };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', browser);
});
afterEach(() => vi.unstubAllGlobals());

describe('public deletion', () => {
  it('deletes through the browser before using server GETs to confirm absence and identify the author', async () => {
    browser.mockResolvedValueOnce(Response.json({ success: true }));
    request.mockResolvedValueOnce(success(user)).mockResolvedValueOnce(absent);
    await expect(deletePublishedPost(id)).resolves.toBeNull();
    expect(browser).toHaveBeenCalledExactlyOnceWith(
      `/api/posts/${id}`,
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    );
    expect(browser.mock.invocationCallOrder[0]).toBeLessThan(request.mock.invocationCallOrder[0]);
    expect(request.mock.calls).toEqual([['/api/auth/me'], [`/api/posts/${id}`]]);
    expect(revalidatePath).toHaveBeenCalledWith(`/blog/${id}`);
    expect(revalidatePath).toHaveBeenCalledWith(`/authors/${user.id}`);
    expect(revalidatePath).toHaveBeenCalledWith('/blog/mine');
  });

  it('returns an ownership error from the browser API without touching the cache', async () => {
    browser.mockResolvedValueOnce(Response.json(notFound, { status: 404 }));
    await expect(deletePublishedPost(id)).resolves.toEqual(notFound);
    expect(request).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rejects invalid identifiers before looking up a session or modifying data', async () => {
    await expect(deletePublishedPost('../mine')).resolves.toMatchObject({ statusCode: 404 });
    await expect(deletePublishedComment(id, '../comment')).resolves.toMatchObject({
      statusCode: 404,
    });
    expect(browser).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it('checks comment membership, deletes through the browser, and then confirms public absence without cookies', async () => {
    browser
      .mockResolvedValueOnce(Response.json({ comments: [{ id: commentId }] }))
      .mockResolvedValueOnce(Response.json({ success: true }));
    request.mockResolvedValueOnce(success(user));
    publicGet
      .mockResolvedValueOnce({ id, author: { id: postAuthorId }, comments: [] })
      .mockResolvedValueOnce({ id, comments: [{ id: commentId, author: user }] });
    await expect(deletePublishedComment(id, commentId)).resolves.toBeNull();
    expect(browser).toHaveBeenNthCalledWith(
      1,
      `/api/posts/${id}`,
      expect.objectContaining({ cache: 'no-store' }),
    );
    expect(browser).toHaveBeenNthCalledWith(
      2,
      `/api/comments/${commentId}`,
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    );
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/auth/me');
    expect(publicGet.mock.calls).toEqual([[`/api/posts/${id}`, 0], [`/api/posts/${id}`]]);
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([
      [`/blog/${id}`],
      [`/authors/${postAuthorId}`],
      ['/blog/mine'],
    ]);
  });

  it('does not remove a comment or invalidate when the supplied post is unrelated', async () => {
    browser.mockResolvedValueOnce(Response.json({ comments: [] }));
    await expect(deletePublishedComment(id, commentId)).resolves.toMatchObject({ statusCode: 404 });
    expect(browser).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
  });

  it('keeps the cached post on rejected comment deletion', async () => {
    browser
      .mockResolvedValueOnce(Response.json({ comments: [{ id: commentId }] }))
      .mockResolvedValueOnce(Response.json(notFound, { status: 404 }));
    await expect(deletePublishedComment(id, commentId)).resolves.toEqual(notFound);
    expect(request).not.toHaveBeenCalled();
  });
});

describe('read-only cache authorization', () => {
  it.each([401, 403, 503])(
    'leaves cache alone when checking the session returns %i',
    async (status) => {
      request.mockResolvedValueOnce({ ...absent, status });
      await expect(revalidateBlogPost(id, { kind: 'deleted' })).resolves.toBe(false);
      expect(request).toHaveBeenCalledExactlyOnceWith('/api/auth/me');
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it('checks the password-change gate without redirecting a mutation caller', async () => {
    request.mockResolvedValueOnce(success({ ...user, mustChangePassword: true }));
    await expect(revalidateBlogPost(id, { kind: 'saved' })).resolves.toBe(false);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('accepts only valid scoped IDs and fixed operation kinds', async () => {
    await expect(revalidateBlogPost('/admin', { kind: 'saved' })).resolves.toBe(false);
    await expect(
      revalidateBlogPost(id, { kind: 'comment-deleted', commentId: '/blog' }),
    ).resolves.toBe(false);
    // @ts-expect-error Public Server Function callers can send arbitrary runtime inputs.
    await expect(revalidateBlogPost(id, { kind: 'all' })).resolves.toBe(false);
    expect(request).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('confirms the saved post matches both the requested ID and the authenticated owner', async () => {
    for (const post of [
      { id, author: { id: 'unrelated' } },
      { id: commentId, author: user },
    ]) {
      request.mockResolvedValueOnce(success(user)).mockResolvedValueOnce(success(post));
      await expect(revalidateBlogPost(id, { kind: 'saved' })).resolves.toBe(false);
    }
    expect(revalidatePath).not.toHaveBeenCalled();
    request
      .mockResolvedValueOnce(success(user))
      .mockResolvedValueOnce(success({ id, author: user }));
    await expect(revalidateBlogPost(id, { kind: 'saved' })).resolves.toBe(true);
    expect(revalidatePath).toHaveBeenCalledWith(`/authors/${user.id}`);
  });

  it('does not invalidate an existing post or interpret a backend outage as deletion', async () => {
    for (const post of [success({ id, author: user }), { ...absent, status: 503 }]) {
      request.mockResolvedValueOnce(success(user)).mockResolvedValueOnce(post);
      await expect(revalidateBlogPost(id, { kind: 'deleted' })).resolves.toBe(false);
    }
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('cannot invalidate another author’s page using an unrelated or absent cached comment', async () => {
    for (const snapshot of [
      null,
      { id, comments: [] },
      { id, comments: [{ id: commentId, author: { id: 'another-commenter' } }] },
    ]) {
      request.mockResolvedValueOnce(success(user));
      publicGet
        .mockResolvedValueOnce({ id, author: { id: postAuthorId }, comments: [] })
        .mockResolvedValueOnce(snapshot);
      await expect(revalidateBlogPost(id, { kind: 'comment-deleted', commentId })).resolves.toBe(
        false,
      );
    }
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('repairs only the author listing when a new comment never reached the cached story', async () => {
    request.mockResolvedValueOnce(success(user));
    publicGet
      .mockResolvedValueOnce({ id, author: { id: postAuthorId }, comments: [], commentCount: 0 })
      .mockResolvedValueOnce({ id, comments: [] })
      .mockResolvedValueOnce({ id: postAuthorId, posts: { data: [{ id, commentCount: 1 }] } });

    await expect(revalidateBlogPost(id, { kind: 'comment-deleted', commentId })).resolves.toBe(true);
    expect(publicGet.mock.calls).toEqual([
      [`/api/posts/${id}`, 0], [`/api/posts/${id}`], [`/api/authors/${postAuthorId}`],
    ]);
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith(`/authors/${postAuthorId}`);
  });

  it.each([
    { id: postAuthorId, posts: { data: [{ id, commentCount: 1 }] } },
    { id: postAuthorId, posts: { data: [{ id, commentCount: 0 }] } },
    { id: postAuthorId, posts: { data: [{ id: commentId, commentCount: 4 }] } },
    { id: user.id, posts: { data: [{ id, commentCount: 4 }] } },
    null,
  ])('skips author invalidation without a confirmed stale count on the matching card', async (author) => {
    request.mockResolvedValueOnce(success(user));
    publicGet
      .mockResolvedValueOnce({ id, author: { id: postAuthorId }, comments: [], commentCount: 1 })
      .mockResolvedValueOnce({ id, comments: [] })
      .mockResolvedValueOnce(author);
    await expect(revalidateBlogPost(id, { kind: 'comment-deleted', commentId })).resolves.toBe(false);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('purges an owned stale comment from the public story even when its author has no public ID', async () => {
    request.mockResolvedValueOnce(success(user));
    publicGet
      .mockResolvedValueOnce({ id, author: { name: 'Deleted user' }, comments: [], commentCount: 0 })
      .mockResolvedValueOnce({ id, comments: [{ id: commentId, author: user }] });
    await expect(revalidateBlogPost(id, { kind: 'comment-deleted', commentId })).resolves.toBe(true);
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith(`/blog/${id}`);
  });

  it('only refreshes the declared public parent once its comment is absent', async () => {
    for (const post of [
      null,
      { id: commentId, author: user, comments: [] },
      { id, author: user, comments: [{ id: commentId }] },
      { id, author: { id: '../bogus' }, comments: [] },
    ]) {
      request.mockResolvedValueOnce(success(user));
      publicGet.mockResolvedValueOnce(post);
      await expect(revalidateBlogPost(id, { kind: 'comment-deleted', commentId })).resolves.toBe(
        false,
      );
    }
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
