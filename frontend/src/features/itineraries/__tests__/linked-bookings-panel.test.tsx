import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import type { Itinerary, LinkedBooking } from '../types';
import { LinkedBookingsPanel } from '../components/linked-bookings-panel';

const apiMock = vi.hoisted(() => ({
  linkBooking: vi.fn(),
  unlinkBooking: vi.fn(),
  getItinerary: vi.fn(),
}));
const candidatesMock = vi.hoisted(() => ({ loadBookingCandidates: vi.fn() }));
const routerMock = vi.hoisted(() => ({ refresh: vi.fn() }));
const authMock = vi.hoisted(() => ({ redirectToLogin: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api', () => apiMock);
vi.mock('../linked-bookings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../linked-bookings')>();
  return { ...actual, loadBookingCandidates: candidatesMock.loadBookingCandidates };
});
vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));
vi.mock('sonner', () => ({ toast: toastMock }));

const link: LinkedBooking = {
  _id: 'subdocument-999',
  bookingType: 'flight',
  bookingId: 'booking-abc123',
  amountMinor: 45000,
  currency: 'USD',
};

const itinerary: Itinerary = {
  _id: 'itinerary-1',
  userId: 'user-1',
  title: 'Cairo trip',
  countries: ['EG'],
  startDate: '2026-12-01',
  visibility: 'private',
  version: 3,
  days: [
    {
      _id: 'day-1',
      order: 1,
      cityId: 'cairo',
      activities: [],
      budgets: [],
      linkedBookings: [link],
      dayDate: '2026-12-01',
    },
  ],
  transportCosts: [],
  isHidden: false,
  cityGroups: [],
  totals: {
    byCategory: [
      { category: 'food', plannedMinor: 0, actualMinor: 0 },
      { category: 'accommodation', plannedMinor: 0, actualMinor: 0 },
      { category: 'in_city_transport', plannedMinor: 0, actualMinor: 0 },
      { category: 'activities', plannedMinor: 0, actualMinor: 45000 },
    ],
    byDay: [{ dayId: 'day-1', plannedMinor: 0, actualMinor: 45000 }],
    transportMinor: 0,
    grandTotalMinor: 45000,
    displayCurrency: 'USD',
    conversionAvailable: true,
  },
};

const withoutLink: Itinerary = {
  ...itinerary,
  version: 4,
  days: [{ ...itinerary.days[0]!, linkedBookings: [] }],
};

function openUnlink() {
  fireEvent.click(screen.getByRole('button', { name: /Unlink Booking abc123/ }));
}

function confirmUnlink() {
  const buttons = screen.getAllByRole('button', { name: 'Unlink booking' });
  fireEvent.click(buttons[buttons.length - 1]!);
}

describe('LinkedBookingsPanel (ITN-27)', () => {
  beforeEach(() => {
    candidatesMock.loadBookingCandidates.mockReset().mockResolvedValue({ flights: [], hotels: [] });
    apiMock.linkBooking.mockReset();
    apiMock.unlinkBooking.mockReset().mockResolvedValue(withoutLink);
    apiMock.getItinerary.mockReset().mockResolvedValue(withoutLink);
    routerMock.refresh.mockReset();
    authMock.redirectToLogin.mockReset();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(cleanup);

  it('confirms via ConfirmDialog and unlinks with link.bookingId, not link._id', async () => {
    const onChange = vi.fn();
    render(<LinkedBookingsPanel itinerary={itinerary} onItineraryChange={onChange} />);

    openUnlink();
    expect(screen.getByText('Unlink this booking?')).toBeInTheDocument();
    expect(apiMock.unlinkBooking).not.toHaveBeenCalled();

    confirmUnlink();

    await waitFor(() =>
      expect(apiMock.unlinkBooking).toHaveBeenCalledWith('itinerary-1', 'booking-abc123'),
    );
    expect(apiMock.unlinkBooking.mock.calls[0]?.[1]).not.toBe(link._id);
    expect(onChange).toHaveBeenCalledWith(withoutLink);
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it('shows a 400 VALIDATION_FAILED message without replacing the itinerary', async () => {
    apiMock.unlinkBooking.mockRejectedValue(
      new ApiRequestError({
        statusCode: 400,
        error: 'VALIDATION_FAILED',
        message: 'bookingId is already linked to this itinerary',
        details: [],
      }),
    );
    render(<LinkedBookingsPanel itinerary={itinerary} onItineraryChange={vi.fn()} />);

    openUnlink();
    confirmUnlink();

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(
        'bookingId is already linked to this itinerary',
      ),
    );
  });

  it('refetches the latest itinerary on 409 VERSION_CONFLICT', async () => {
    apiMock.unlinkBooking.mockRejectedValue(
      new ApiRequestError({
        statusCode: 409,
        error: 'VERSION_CONFLICT',
        message: 'The itinerary changed; reload and retry.',
        details: [],
      }),
    );
    render(<LinkedBookingsPanel itinerary={itinerary} onItineraryChange={vi.fn()} />);

    openUnlink();
    confirmUnlink();

    await waitFor(() => expect(apiMock.getItinerary).toHaveBeenCalledWith('itinerary-1'));
    expect(toastMock.error).toHaveBeenCalledWith(
      'This itinerary changed elsewhere. Loading the latest version.',
    );
  });

  it('offers an inline Try again button when the booking load fails', async () => {
    candidatesMock.loadBookingCandidates
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ flights: [], hotels: [] });
    render(<LinkedBookingsPanel itinerary={itinerary} onItineraryChange={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your bookings could not be loaded.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('disables linking when the itinerary has no days', async () => {
    render(
      <LinkedBookingsPanel
        itinerary={{ ...itinerary, days: [] }}
        onItineraryChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/Add a day to this itinerary before linking a booking/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Link a booking/ })).toBeDisabled(),
    );
  });
});
