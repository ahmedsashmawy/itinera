import * as React from 'react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '@/lib/api/types';
import { HotelReviewsSection } from '../hotel-reviews-section';
import { TRAVELER, json, renderWithQuery } from './test-utils';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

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

const HOTEL_MODERATOR: UserProfile = {
  ...TRAVELER,
  id: 'mod-1',
  name: 'Hotel Desk',
  email: 'desk@example.com',
  role: 'moderator',
  providerType: 'hotel',
  providerId: 'hotel-1',
};

type FetchMock = ReturnType<typeof vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>>;

function replyCalls(fetchMock: FetchMock) {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
}

describe('HotelReviewsSection reply (HTL-26)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  it('offers a reply only on unanswered reviews, and only to this hotel\'s moderator', async () => {
    authState.user = { ...HOTEL_MODERATOR, providerId: 'hotel-2' };
    vi.stubGlobal('fetch', vi.fn(async () => json(PAGE)));
    const { unmount } = renderWithQuery(<HotelReviewsSection hotelId="hotel-1" initialRatingAvg={4} initialRatingCount={2} />);
    expect(await screen.findByText('Best breakfast in Cairo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reply as the hotel' })).not.toBeInTheDocument();
    unmount();

    authState.user = HOTEL_MODERATOR;
    renderWithQuery(<HotelReviewsSection hotelId="hotel-1" initialRatingAvg={4} initialRatingCount={2} />);
    expect(await screen.findByText('Best breakfast in Cairo')).toBeInTheDocument();
    // rev-2 already has a reply; only rev-1 can be answered.
    expect(screen.getAllByRole('button', { name: 'Reply as the hotel' })).toHaveLength(1);
  });

  it('posts the trimmed reply once and shows it in place of the form', async () => {
    authState.user = HOTEL_MODERATOR;
    const replied = { ...PAGE.data[1], reply: { body: 'Sorry about the noise, we fixed it.', at: '2099-04-05T09:00:00.000Z' } };
    let saved = false;
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async (_input, init) => {
      if (init?.method === 'POST') {
        saved = true;
        return json(replied, 201);
      }
      return json(saved ? { ...PAGE, data: [PAGE.data[0], replied] } : PAGE);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderWithQuery(<HotelReviewsSection hotelId="hotel-1" initialRatingAvg={4} initialRatingCount={2} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Reply as the hotel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Post reply' }));
    expect(await screen.findAllByText('Write a reply before posting.')).not.toHaveLength(0);
    expect(replyCalls(fetchMock)).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Reply to Nour Hassan'), {
      target: { value: '  Sorry about the noise, we fixed it.  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post reply' }));

    expect(await screen.findByText('Sorry about the noise, we fixed it.')).toBeInTheDocument();
    const [[url, init]] = replyCalls(fetchMock);
    expect(String(url)).toBe('/api/reviews/rev-1/reply');
    expect(JSON.parse(String(init?.body))).toEqual({ body: 'Sorry about the noise, we fixed it.' });
    expect(toastMock.success).toHaveBeenCalledWith('Your reply is posted.');
    expect(screen.queryByRole('button', { name: 'Reply as the hotel' })).not.toBeInTheDocument();
  });

  it('explains a duplicate reply and reloads the reviews', async () => {
    authState.user = HOTEL_MODERATOR;
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async (_input, init) =>
      init?.method === 'POST'
        ? json({ statusCode: 409, error: 'DUPLICATE', message: 'That review already has a reply.', details: [] }, 409)
        : json(PAGE),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderWithQuery(<HotelReviewsSection hotelId="hotel-1" initialRatingAvg={4} initialRatingCount={2} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Reply as the hotel' }));
    fireEvent.change(screen.getByLabelText('Reply to Nour Hassan'), { target: { value: 'Thank you!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post reply' }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('This review already has a reply.'));
    const listLoads = () => fetchMock.mock.calls.filter(([, init]) => init?.method !== 'POST').length;
    await waitFor(() => expect(listLoads()).toBe(2));
  });

  it('keeps the form open with a message when the server refuses the moderator', async () => {
    authState.user = HOTEL_MODERATOR;
    vi.stubGlobal(
      'fetch',
      vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async (_input, init) =>
        init?.method === 'POST'
          ? json({ statusCode: 403, error: 'FORBIDDEN', message: 'Forbidden', details: [] }, 403)
          : json(PAGE),
      ),
    );
    renderWithQuery(<HotelReviewsSection hotelId="hotel-1" initialRatingAvg={4} initialRatingCount={2} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Reply as the hotel' }));
    fireEvent.change(screen.getByLabelText('Reply to Nour Hassan'), { target: { value: 'Thank you!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post reply' }));

    expect(await screen.findByText("Only this hotel's moderator can reply to its reviews.")).toBeInTheDocument();
    expect(screen.getByLabelText('Reply to Nour Hassan')).toHaveValue('Thank you!');
  });
});
