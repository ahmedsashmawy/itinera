import * as React from 'react';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatMoney } from '@/lib/format/money';
import { HotelBookingDetail } from '../hotel-booking-detail';
import { NoopResizeObserver, bookingFixture, json, renderWithQuery } from './test-utils';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

vi.mock('@number-flow/react', () => ({
  default: ({ value }: { value: number }) => <span>{value}</span>,
  NumberFlowGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

type Call = [RequestInfo | URL, RequestInit | undefined];

describe('HotelBookingDetail', () => {
  beforeEach(() => {
    toastMock.success.mockReset();
    vi.stubGlobal('ResizeObserver', NoopResizeObserver);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('previews the refund with confirm:false, then cancels the whole reservation with confirm:true (HTL-21)', async () => {
    const booking = bookingFixture();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/hotel-bookings/bk1/cancel') {
        const { confirm } = JSON.parse(String(init?.body)) as { confirm: boolean };
        const refund = { allowed: true, daysRemaining: 11, refundPercent: 50, refundMinor: 27000, feeMinor: 27000 };
        if (!confirm) return json(refund);
        return json({
          booking: {
            ...booking,
            cancellationPreview: undefined,
            status: 'cancelled',
            cancellation: { feeMinor: 27000, refundPercent: 50, refundMinor: 27000, refundStatus: 'pending', at: '2099-02-27T09:00:00.000Z' },
          },
          refund,
        });
      }
      return json(booking);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithQuery(<HotelBookingDetail initialBooking={booking} />);

    // Once in the header, once under the confirmed stay's check-in QR code.
    expect(screen.getAllByText('HTL-7Q2K9M')).toHaveLength(2);
    expect(screen.getByText('Your stay is confirmed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel reservation' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Refund (50%)')).toBeInTheDocument();
    expect(within(dialog).getAllByText(formatMoney(27_000).replace(/\u00a0/g, ' '))).toHaveLength(2);
    expect(within(dialog).getByText(/All 2 rooms are released/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel reservation' }));

    expect(await screen.findByText('Refund processing')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel reservation' })).not.toBeInTheDocument();
    const bodies = (fetchMock.mock.calls as Call[])
      .filter(([url]) => String(url).endsWith('/cancel'))
      .map(([, init]) => JSON.parse(String(init?.body)));
    expect(bodies).toEqual([{ confirm: false }, { confirm: true }]);
    expect(toastMock.success).toHaveBeenCalledWith(
      `Reservation cancelled. ${formatMoney(27_000)} will be refunded.`,
    );
  });

  it('explains a 409 VERSION_CONFLICT instead of cancelling', async () => {
    const booking = bookingFixture();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).endsWith('/cancel')
          ? json({ statusCode: 409, error: 'VERSION_CONFLICT', message: 'Too late', details: [] }, 409)
          : json(booking),
      ),
    );

    renderWithQuery(<HotelBookingDetail initialBooking={booking} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel reservation' }));

    expect(await screen.findByText(/cancellation closes on the check-in date/)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('shows the hold countdown and the checkout link for a pending payment (HTL-18)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({})));
    const booking = bookingFixture({
      status: 'pending_payment',
      reference: undefined,
      cancellationPreview: undefined,
      holdExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    });

    renderWithQuery(<HotelBookingDetail initialBooking={booking} />);

    expect(screen.getByText('Your rooms are on hold')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Continue to payment/ })).toHaveAttribute('href', '/checkout/hotel/bk1');
    expect(screen.getByText('A booking reference is issued after payment.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/minutes left/)).toBeInTheDocument());
  });
});
