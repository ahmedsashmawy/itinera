import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import { VisibilityToggle } from '../components/visibility-toggle';

const apiMock = vi.hoisted(() => ({ updateItinerary: vi.fn() }));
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

const itineraryId = '68f000000000000000000002';

describe('VisibilityToggle', () => {
  beforeEach(() => {
    apiMock.updateItinerary.mockReset();
    routerMock.refresh.mockReset();
    authMock.redirectToLogin.mockReset();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(cleanup);

  it('confirms before publishing and refreshes the server view', async () => {
    apiMock.updateItinerary.mockResolvedValue({});

    render(<VisibilityToggle itineraryId={itineraryId} visibility="private" />);

    fireEvent.click(screen.getByRole('button', { name: 'Make public' }));
    expect(screen.getByText('Make this itinerary public?')).toBeInTheDocument();
    expect(apiMock.updateItinerary).not.toHaveBeenCalled();

    const buttons = screen.getAllByRole('button', { name: 'Make public' });
    fireEvent.click(buttons[buttons.length - 1]!);

    await waitFor(() =>
      expect(apiMock.updateItinerary).toHaveBeenCalledWith(itineraryId, {
        visibility: 'public',
      }),
    );
    expect(routerMock.refresh).toHaveBeenCalled();
  });

  it('makes a public itinerary private without a confirmation gate', async () => {
    apiMock.updateItinerary.mockResolvedValue({});

    render(<VisibilityToggle itineraryId={itineraryId} visibility="public" />);
    fireEvent.click(screen.getByRole('button', { name: 'Make private' }));

    await waitFor(() =>
      expect(apiMock.updateItinerary).toHaveBeenCalledWith(itineraryId, {
        visibility: 'private',
      }),
    );
    expect(screen.queryByText('Make this itinerary public?')).not.toBeInTheDocument();
  });

  it('sends ACC-10 expired sessions to login instead of toasting', async () => {
    apiMock.updateItinerary.mockRejectedValue(
      new ApiRequestError({
        statusCode: 401,
        error: 'AUTH_REQUIRED',
        message: 'Please sign in again.',
        details: [],
      }),
    );

    render(<VisibilityToggle itineraryId={itineraryId} visibility="public" />);
    fireEvent.click(screen.getByRole('button', { name: 'Make private' }));

    await waitFor(() => expect(authMock.redirectToLogin).toHaveBeenCalledTimes(1));
    expect(toastMock.error).not.toHaveBeenCalled();
  });
});
