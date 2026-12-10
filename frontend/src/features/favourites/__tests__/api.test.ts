import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFavourite, deleteFavourite, findFavouriteId, listFavourites } from '../api';

const clientMock = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', () => clientMock);

const hotelId = '674a1f0e8b3c2a0012ab34cd';

function page(rows: { id: string; targetId: string }[], pageNo: number, totalPages: number) {
  return {
    data: rows.map((row) => ({
      ...row,
      targetType: 'hotel',
      target: null,
      createdAt: '2026-12-07T18:00:00.000Z',
    })),
    meta: { page: pageNo, limit: 10, total: totalPages * 10, totalPages },
  };
}

describe('favourites api', () => {
  beforeEach(() => clientMock.apiFetch.mockReset());

  it('lists with page and an optional type filter', async () => {
    clientMock.apiFetch.mockResolvedValue(page([], 1, 0));
    await listFavourites(2, 'itinerary');
    await listFavourites();
    expect(clientMock.apiFetch).toHaveBeenNthCalledWith(1, '/api/favourites?page=2&type=itinerary');
    expect(clientMock.apiFetch).toHaveBeenNthCalledWith(2, '/api/favourites?page=1');
  });

  it('posts { targetType, targetId } and deletes by favourite record id', async () => {
    clientMock.apiFetch.mockResolvedValue({});
    await createFavourite('hotel', hotelId);
    await deleteFavourite('fav-1');
    expect(clientMock.apiFetch).toHaveBeenNthCalledWith(1, '/api/favourites', {
      method: 'POST',
      body: JSON.stringify({ targetType: 'hotel', targetId: hotelId }),
    });
    expect(clientMock.apiFetch).toHaveBeenNthCalledWith(2, '/api/favourites/fav-1', {
      method: 'DELETE',
    });
  });

  it('walks pages of one type until the target is found', async () => {
    clientMock.apiFetch
      .mockResolvedValueOnce(page([{ id: 'fav-a', targetId: 'other' }], 1, 3))
      .mockResolvedValueOnce(page([{ id: 'fav-b', targetId: hotelId }], 2, 3));

    await expect(findFavouriteId('hotel', hotelId)).resolves.toBe('fav-b');
    expect(clientMock.apiFetch).toHaveBeenCalledTimes(2);
    expect(clientMock.apiFetch).toHaveBeenLastCalledWith('/api/favourites?page=2&type=hotel');
  });

  it('returns null when the target is not saved', async () => {
    clientMock.apiFetch.mockResolvedValueOnce(page([{ id: 'fav-a', targetId: 'other' }], 1, 1));
    await expect(findFavouriteId('hotel', hotelId)).resolves.toBeNull();
  });
});
