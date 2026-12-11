import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePathMock = vi.hoisted(() => vi.fn());
const serverApiFetchMock = vi.hoisted(() => vi.fn());
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@/lib/api/server', () => ({ serverApiFetch: serverApiFetchMock }));

import { revalidatePublicItinerary } from '../public-revalidation';

const ID = 'a'.repeat(24);

describe('revalidatePublicItinerary (ITN-20)', () => {
  beforeEach(() => {
    revalidatePathMock.mockReset();
    serverApiFetchMock.mockReset();
  });

  it('drops the cached public page for the owner', async () => {
    serverApiFetchMock.mockResolvedValue({ ok: true, status: 200, data: { _id: ID } });
    await expect(revalidatePublicItinerary(ID)).resolves.toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith(`/itineraries/public/${ID}`);
  });

  it('drops it once the itinerary is gone', async () => {
    serverApiFetchMock.mockResolvedValue({ ok: false, status: 404 });
    await expect(revalidatePublicItinerary(ID)).resolves.toBe(true);
  });

  it('refuses a caller who cannot read it, a failed lookup, and a malformed id', async () => {
    serverApiFetchMock.mockResolvedValue({ ok: false, status: 403 });
    await expect(revalidatePublicItinerary(ID)).resolves.toBe(false);
    serverApiFetchMock.mockResolvedValue({ ok: false, status: 503 });
    await expect(revalidatePublicItinerary(ID)).resolves.toBe(false);
    await expect(revalidatePublicItinerary('../blog')).resolves.toBe(false);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
