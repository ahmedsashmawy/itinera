import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import { DeleteItineraryButton } from '../components/delete-itinerary-button';

const apiMock = vi.hoisted(() => ({ deleteItinerary: vi.fn() }));
const routerMock = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
}));
const authMock = vi.hoisted(() => ({ redirectToLogin: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api', () => apiMock);
vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));
vi.mock('sonner', () => ({ toast: toastMock }));

const itineraryId = '68f000000000000000000001';

function confirmDialog() {
  const buttons = screen.getAllByRole('button', { name: 'Delete itinerary' });
  fireEvent.click(buttons[buttons.length - 1]!);
}

describe('DeleteItineraryButton', () => {
  beforeEach(() => {
    apiMock.deleteItinerary.mockReset();
    routerMock.push.mockReset();
    routerMock.refresh.mockReset();
    routerMock.replace.mockReset();
    authMock.redirectToLogin.mockReset();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(cleanup);

  it('confirms before deleting, then redirects and refreshes', async () => {
    apiMock.deleteItinerary.mockResolvedValue({ deleted: true });

    render(
      <DeleteItineraryButton
        itineraryId={itineraryId}
        title="Tokyo trip"
        redirectTo="/itineraries"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete itinerary' }));
    expect(screen.getByText('Delete this itinerary?')).toBeInTheDocument();
    expect(apiMock.deleteItinerary).not.toHaveBeenCalled();

    confirmDialog();

    await waitFor(() => expect(apiMock.deleteItinerary).toHaveBeenCalledWith(itineraryId));
    expect(toastMock.success).toHaveBeenCalledWith('"Tokyo trip" deleted');
    expect(routerMock.push).toHaveBeenCalledWith('/itineraries');
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it('names icon-only delete buttons after the itinerary', () => {
    render(<DeleteItineraryButton itineraryId={itineraryId} title="Tokyo trip" size="icon" />);

    expect(screen.getByRole('button', { name: 'Delete Tokyo trip' })).toBeInTheDocument();
  });

  it('sends ACC-10 expired sessions to login instead of toasting', async () => {
    apiMock.deleteItinerary.mockRejectedValue(
      new ApiRequestError({
        statusCode: 401,
        error: 'AUTH_REQUIRED',
        message: 'Please sign in again.',
        details: [],
      }),
    );

    render(<DeleteItineraryButton itineraryId={itineraryId} title="Tokyo trip" />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete itinerary' }));
    confirmDialog();

    await waitFor(() => expect(authMock.redirectToLogin).toHaveBeenCalledTimes(1));
    expect(toastMock.error).not.toHaveBeenCalled();
  });
});
