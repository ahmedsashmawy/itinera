import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePathMock = vi.hoisted(() => vi.fn());
const serverApiFetchMock = vi.hoisted(() => vi.fn());
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@/lib/api/server', () => ({ serverApiFetch: serverApiFetchMock }));

import { revalidateModeratedContent } from '../moderation-revalidation';

describe('revalidateModeratedContent (GEN-10)', () => {
  beforeEach(() => {
    revalidatePathMock.mockReset();
    serverApiFetchMock.mockReset();
  });

  it('drops the cached story and author pages after an admin hides a post', async () => {
    serverApiFetchMock.mockResolvedValue({ ok: true, data: { role: 'admin' } });
    await expect(revalidateModeratedContent('post')).resolves.toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith('/blog/[id]', 'page');
    expect(revalidatePathMock).toHaveBeenCalledWith('/authors/[id]', 'page');
  });

  it('drops the cached public itinerary pages after an admin hides an itinerary', async () => {
    serverApiFetchMock.mockResolvedValue({ ok: true, data: { role: 'admin' } });
    await revalidateModeratedContent('itinerary');
    expect(revalidatePathMock).toHaveBeenCalledWith('/itineraries/public/[id]', 'page');
  });

  it('refuses anyone who is not a signed-in admin', async () => {
    serverApiFetchMock.mockResolvedValue({ ok: true, data: { role: 'user' } });
    await expect(revalidateModeratedContent('post')).resolves.toBe(false);
    serverApiFetchMock.mockResolvedValue({ ok: false, status: 401 });
    await expect(revalidateModeratedContent('post')).resolves.toBe(false);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
