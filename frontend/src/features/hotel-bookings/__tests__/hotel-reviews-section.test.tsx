import * as React from 'react';
import { cleanup, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '@/lib/api/types';
import { HotelReviewsSection } from '../hotel-reviews-section';
import { TRAVELER, json, renderWithQuery } from './test-utils';

const authState = vi.hoisted(() => ({ user: null as UserProfile | null }));
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: authState.user, isLoading: false, redirectToLogin: vi.fn() }),
}));
vi.mock('@/features/reports/report-content-button', () => ({
  ReportContentButton: ({ targetType, targetId }: { targetType: string; targetId: string }) => (
    <button type="button">{`Report ${targetType} ${targetId}`}</button>
  ),
}));

const PAGE = {
  data: [
    {
      id: 'rev-2',
      hotelId: 'hotel-1',
      bookingId: 'bk2',
      userId: 'u2',
      author: 'Deleted user',
      rating: 5,
      comment: 'Best breakfast in Cairo',
      reply: { body: 'Thank you for staying with us.', at: '2099-04-03T10:00:00.000Z' },
      createdAt: '2099-04-02T10:00:00.000Z',
    },
    {
      id: 'rev-1',
      hotelId: 'hotel-1',
      bookingId: 'bk1',
      userId: 'u1',
      author: 'Nour Hassan',
      rating: 3,
      createdAt: '2099-04-01T10:00:00.000Z',
    },
  ],
  meta: { page: 1, limit: 10, total: 2, totalPages: 1, ratingAvg: 4, ratingCount: 2 },
};

describe('HotelReviewsSection (HTL-24)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows the average and count from meta, reviews newest first, replies, and report buttons', async () => {
    authState.user = TRAVELER;
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () => json(PAGE));
    vi.stubGlobal('fetch', fetchMock);

    renderWithQuery(<HotelReviewsSection hotelId="hotel-1" initialRatingAvg={3.5} initialRatingCount={1} />);

    expect(await screen.findByText('Best breakfast in Cairo')).toBeInTheDocument();
    expect(screen.getByText('4.0')).toBeInTheDocument();
    expect(screen.getByText('2 ratings')).toBeInTheDocument();
    expect(screen.getByText('Thank you for staying with us.')).toBeInTheDocument();
    expect(screen.getByText('Deleted user')).toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/hotels/hotel-1/reviews?page=1');

    // Others' reviews can be reported (GEN-08); your own cannot.
    expect(screen.getByRole('button', { name: 'Report review rev-2' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Report review rev-1' })).not.toBeInTheDocument();
  });

  it('shows the empty state for a hotel without reviews', async () => {
    authState.user = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0, ratingAvg: 0, ratingCount: 0 } })),
    );

    renderWithQuery(<HotelReviewsSection hotelId="hotel-1" initialRatingAvg={0} initialRatingCount={0} />);

    expect(await screen.findByText('No reviews yet')).toBeInTheDocument();
    expect(screen.getByText('Not rated yet')).toBeInTheDocument();
  });
});
