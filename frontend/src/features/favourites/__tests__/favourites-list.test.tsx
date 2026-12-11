import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FavouritesList } from '../favourites-list';
import type { FavouriteListResponse, FavouriteView } from '../types';

const apiMock = vi.hoisted(() => ({ deleteFavourite: vi.fn() }));
const routerMock = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
const authMock = vi.hoisted(() => ({ redirectToLogin: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api', () => apiMock);
vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('next/image', () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} src={src} />
  ),
}));

const hotel: FavouriteView = {
  id: 'fav-hotel',
  targetType: 'hotel',
  targetId: '674a1f0e8b3c2a0012ab34cd',
  target: {
    name: 'Nile View Hotel',
    cityId: 'cairo',
    countryCode: 'EG',
    starClass: 5,
    ratingAvg: 4.5,
    photo: 'http://localhost:3000/uploads/seed/hotel.png',
  },
  createdAt: '2026-12-07T18:00:00.000Z',
};

const itinerary: FavouriteView = {
  id: 'fav-itinerary',
  targetType: 'itinerary',
  targetId: '674a1f0e8b3c2a0012ab3400',
  target: {
    title: 'Two weeks in Japan',
    countries: ['JP'],
    startDate: '2027-03-01',
    dayCount: 14,
    visibility: 'public',
  },
  createdAt: '2026-12-06T18:00:00.000Z',
};

const hidden: FavouriteView = {
  id: 'fav-hidden',
  targetType: 'itinerary',
  targetId: '674a1f0e8b3c2a0012ab3499',
  target: null,
  createdAt: '2026-12-05T18:00:00.000Z',
};

function response(rows: FavouriteView[], page = 1, totalPages = 1): FavouriteListResponse {
  return { data: rows, meta: { page, limit: 10, total: rows.length, totalPages } };
}

describe('FavouritesList', () => {
  beforeEach(() => {
    apiMock.deleteFavourite.mockReset();
    routerMock.push.mockReset();
    routerMock.refresh.mockReset();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(cleanup);

  it('renders hotels and itineraries with links to their pages', () => {
    const { container } = render(<FavouritesList initialData={response([hotel, itinerary])} />);

    expect(screen.getByRole('link', { name: 'Nile View Hotel' })).toHaveAttribute(
      'href',
      `/hotels/${hotel.targetId}`,
    );
    expect(screen.getByRole('link', { name: 'Two weeks in Japan' })).toHaveAttribute(
      'href',
      `/itineraries/public/${itinerary.targetId}`,
    );
    expect(screen.getByText('Cairo, Egypt')).toBeInTheDocument();
    // Decorative photo (alt=""), normalized to the same-origin `/uploads/...` rewrite.
    expect(container.querySelector('img')).toHaveAttribute('src', '/uploads/seed/hotel.png');
    expect(screen.getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows an unavailable card for a null target and removes it after confirming', async () => {
    apiMock.deleteFavourite.mockResolvedValue({ id: hidden.id, deleted: true });
    render(<FavouritesList initialData={response([hotel, hidden])} />);

    expect(screen.getByText('This itinerary is no longer public')).toBeInTheDocument();
    const card = screen.getByText('This itinerary is no longer public').closest('li')!;
    fireEvent.click(within(card).getByRole('button', { name: /remove/i }));

    expect(screen.getByText('Remove from favourites?')).toBeInTheDocument();
    expect(apiMock.deleteFavourite).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(apiMock.deleteFavourite).toHaveBeenCalledWith('fav-hidden'));
    await waitFor(() =>
      expect(screen.queryByText('This itinerary is no longer public')).not.toBeInTheDocument(),
    );
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it('moves back a page when the last item on a later page is removed', async () => {
    apiMock.deleteFavourite.mockResolvedValue({ id: hotel.id, deleted: true });
    render(<FavouritesList initialData={response([hotel], 2, 2)} type="hotel" />);

    fireEvent.click(screen.getByRole('button', { name: /remove nile view hotel/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(routerMock.push).toHaveBeenCalledWith('/favourites?type=hotel'));
  });

  it('keeps the item and shows the error when removal fails', async () => {
    apiMock.deleteFavourite.mockRejectedValue(new Error('offline'));
    render(<FavouritesList initialData={response([hotel])} />);

    fireEvent.click(screen.getByRole('button', { name: /remove nile view hotel/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith('Could not remove this favourite.'),
    );
    // The dialog stays open for a retry, and the card is still listed behind it.
    expect(screen.getByText('Remove from favourites?')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Nile View Hotel', hidden: true }),
    ).toBeInTheDocument();
    expect(routerMock.refresh).not.toHaveBeenCalled();
  });

  it('shows a filter-specific empty state', () => {
    render(<FavouritesList initialData={response([])} type="itinerary" />);
    expect(screen.getByRole('heading', { name: 'No saved itineraries' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Itineraries' })).toHaveAttribute('aria-current', 'page');
  });

  it('points the empty itinerary filter at public itineraries, not hotels', () => {
    render(<FavouritesList initialData={response([])} type="itinerary" />);
    expect(screen.getByRole('link', { name: 'Explore itineraries' })).toHaveAttribute(
      'href',
      '/itineraries/explore',
    );
    expect(screen.queryByRole('link', { name: 'Find a hotel' })).not.toBeInTheDocument();
  });

  it.each([undefined, 'hotel'] as const)('points the empty %s filter at hotels', (type) => {
    render(<FavouritesList initialData={response([])} type={type} />);
    expect(screen.getByRole('link', { name: 'Find a hotel' })).toHaveAttribute('href', '/hotels');
  });
});
