import * as React from 'react';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotelReview } from '../hotel-booking-model';
import { StayReviewPanel } from '../stay-review-panel';
import { NoopResizeObserver, json, renderWithQuery } from './test-utils';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

const MY_REVIEW: HotelReview = {
  id: 'rev-1',
  hotelId: 'hotel-1',
  bookingId: 'bk1',
  userId: 'u1',
  author: 'Nour Hassan',
  rating: 4,
  comment: 'Lovely view',
  createdAt: '2099-04-01T10:00:00.000Z',
};

function reviewsPage(rows: HotelReview[]) {
  return { data: rows, meta: { page: 1, limit: 10, total: rows.length, totalPages: 1, ratingAvg: 4, ratingCount: rows.length } };
}

type Call = [RequestInfo | URL, RequestInit | undefined];

function renderPanel() {
  return renderWithQuery(<StayReviewPanel bookingId="bk1" hotelId="hotel-1" hotelName="Nile View Hotel" />);
}

describe('StayReviewPanel (HTL-23)', () => {
  beforeEach(() => {
    toastMock.success.mockReset();
    vi.stubGlobal('ResizeObserver', NoopResizeObserver);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('requires a rating, then posts { rating } without an empty comment', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/hotels/hotel-1/reviews')) return json(reviewsPage([]));
      if (url === '/api/hotel-bookings/bk1/review' && init?.method === 'POST') {
        return json({ ...MY_REVIEW, rating: 5, comment: undefined }, 201);
      }
      return json({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Post review' }));
    expect(await screen.findByText('Choose a rating from 1 to 5 stars.')).toBeInTheDocument();
    expect((fetchMock.mock.calls as Call[]).some(([, init]) => init?.method === 'POST')).toBe(false);

    fireEvent.click(screen.getByRole('radio', { name: '5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: 'Post review' }));

    expect(await screen.findByText('No written review, just the rating.')).toBeInTheDocument();
    const post = (fetchMock.mock.calls as Call[]).find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ rating: 5 });
  });

  it('edits with a PATCH of only the cleared comment (null), then deletes after confirming', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/hotels/hotel-1/reviews')) return json(reviewsPage([MY_REVIEW]));
      if (url === '/api/reviews/rev-1' && init?.method === 'PATCH') return json({ ...MY_REVIEW, comment: undefined });
      if (url === '/api/reviews/rev-1' && init?.method === 'DELETE') return json({ id: 'rev-1', deleted: true });
      return json({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPanel();
    expect(await screen.findByText('Lovely view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit review' }));
    fireEvent.change(screen.getByLabelText(/Review/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('No written review, just the rating.')).toBeInTheDocument();
    const patch = (fetchMock.mock.calls as Call[]).find(([, init]) => init?.method === 'PATCH');
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ comment: null });

    fireEvent.click(screen.getByRole('button', { name: 'Delete review' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete review' }));

    expect(await screen.findByRole('button', { name: 'Post review' })).toBeInTheDocument();
    await waitFor(() =>
      expect((fetchMock.mock.calls as Call[]).some(([, init]) => init?.method === 'DELETE')).toBe(true),
    );
  });

  it('toasts when the review can no longer be changed, since the form closes', async () => {
    toastMock.error.mockReset();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
        init?.method === 'PATCH'
          ? json({ statusCode: 404, error: 'NOT_FOUND', message: 'No such review', details: [] }, 404)
          : json(reviewsPage([MY_REVIEW])),
      ),
    );

    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit review' }));
    fireEvent.click(screen.getByRole('radio', { name: '2 stars' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('This review can no longer be changed.'));
    expect(await screen.findByRole('button', { name: 'Edit review' })).toBeInTheDocument();
  });

  it('saving an unchanged review sends nothing (PATCH rejects {})', async () => {
    const fetchMock = vi.fn(async () => json(reviewsPage([MY_REVIEW])));
    vi.stubGlobal('fetch', fetchMock);

    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('button', { name: 'Edit review' })).toBeInTheDocument();
    expect((fetchMock.mock.calls as unknown as Call[]).some(([, init]) => init?.method === 'PATCH')).toBe(false);
  });
});
