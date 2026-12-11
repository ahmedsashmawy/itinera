import * as React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import { FavouriteToggle } from '../favourite-toggle';

const apiMock = vi.hoisted(() => ({
  createFavourite: vi.fn(),
  deleteFavourite: vi.fn(),
  findFavouriteId: vi.fn(),
}));
const authState = vi.hoisted(() => ({
  user: null as null | { id: string; role: 'user' | 'moderator' | 'admin' },
  isLoading: false,
  redirectToLogin: vi.fn(),
}));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));

vi.mock('../api', () => apiMock);
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authState }));
vi.mock('sonner', () => ({ toast: toastMock }));

const hotelId = '674a1f0e8b3c2a0012ab34cd';
const favouriteId = '674a1f0e8b3c2a0012ab34e0';
const otherHotelId = '674a1f0e8b3c2a0012ab34ce';
const hotelName = 'Save hotel to favourites';

function toggle(name: string | RegExp = hotelName) {
  return screen.getByRole('button', { name });
}

function apiError(statusCode: number, error: string, message = 'Request failed.') {
  return new ApiRequestError({ statusCode, error, message, details: [] });
}

describe('FavouriteToggle', () => {
  beforeEach(() => {
    Object.values(apiMock).forEach((fn) => fn.mockReset());
    Object.values(toastMock).forEach((fn) => fn.mockReset());
    authState.redirectToLogin.mockReset();
    authState.user = { id: 'user-1', role: 'user' };
    authState.isLoading = false;
  });

  afterEach(cleanup);

  it('sends guests to sign in (ACC-10) without calling the API', () => {
    authState.user = null;
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);

    fireEvent.click(toggle());

    expect(authState.redirectToLogin).toHaveBeenCalledTimes(1);
    expect(apiMock.findFavouriteId).not.toHaveBeenCalled();
    expect(apiMock.createFavourite).not.toHaveBeenCalled();
  });

  it('looks up the saved state and removes by the favourite record id, not targetId', async () => {
    apiMock.findFavouriteId.mockResolvedValue(favouriteId);
    apiMock.deleteFavourite.mockResolvedValue({ id: favouriteId, deleted: true });
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);

    await waitFor(() => expect(toggle()).toHaveAttribute('aria-pressed', 'true'));
    const button = toggle();
    expect(button).toHaveTextContent(/^Save$/);
    expect(apiMock.findFavouriteId).toHaveBeenCalledWith('hotel', hotelId);

    fireEvent.click(button);

    await waitFor(() => expect(apiMock.deleteFavourite).toHaveBeenCalledWith(favouriteId));
    expect(apiMock.deleteFavourite).not.toHaveBeenCalledWith(hotelId);
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-pressed', 'false'));
    expect(toggle()).toHaveTextContent('Save');
  });

  it('saves with { targetType, targetId } and keeps the returned favourite id', async () => {
    apiMock.createFavourite.mockResolvedValue({ id: favouriteId });
    apiMock.deleteFavourite.mockResolvedValue({ id: favouriteId, deleted: true });
    render(<FavouriteToggle targetType="itinerary" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(toggle('Save itinerary to favourites'));
    await waitFor(() => expect(apiMock.createFavourite).toHaveBeenCalledWith('itinerary', hotelId));
    expect(apiMock.findFavouriteId).not.toHaveBeenCalled();

    const saved = screen.getByRole('button', { name: 'Save itinerary to favourites' });
    await waitFor(() => expect(saved).toHaveAttribute('aria-pressed', 'true'));
    await waitFor(() => expect(saved).not.toBeDisabled());
    fireEvent.click(saved);
    await waitFor(() => expect(apiMock.deleteFavourite).toHaveBeenCalledWith(favouriteId));
  });

  it('treats 409 DUPLICATE as already saved and recovers the record id', async () => {
    apiMock.createFavourite.mockRejectedValue(apiError(409, 'DUPLICATE', 'Already in your favourites.'));
    apiMock.findFavouriteId.mockResolvedValue(favouriteId);
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(toggle());

    await waitFor(() => expect(apiMock.findFavouriteId).toHaveBeenCalledWith('hotel', hotelId));
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-pressed', 'true'));
    expect(toastMock.error).not.toHaveBeenCalled();
    expect(toastMock.info).toHaveBeenCalled();
  });

  it('rolls back the optimistic save and explains a 404', async () => {
    apiMock.createFavourite.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Hotel not found.'));
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(toggle());

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('This hotel can no longer be saved.'));
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  });

  it('sends an expired session to sign in', async () => {
    apiMock.createFavourite.mockRejectedValue(apiError(401, 'AUTH_REQUIRED'));
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(toggle());

    await waitFor(() => expect(authState.redirectToLogin).toHaveBeenCalledTimes(1));
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it('is disabled with a reason for moderators and admins', () => {
    authState.user = { id: 'moderator-1', role: 'moderator' };
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);

    expect(toggle()).toBeDisabled();
    expect(screen.getByText('Favourites are for traveller accounts.')).toBeInTheDocument();
    expect(apiMock.findFavouriteId).not.toHaveBeenCalled();
  });

  it('keeps one accessible name and reports the state with aria-pressed', async () => {
    apiMock.createFavourite.mockResolvedValue({ id: favouriteId });
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />);

    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle());

    await waitFor(() => expect(toggle()).toHaveAttribute('aria-pressed', 'true'));
    expect(toggle()).toHaveAccessibleName(hotelName);
    expect(screen.queryByRole('button', { name: /saved/i })).not.toBeInTheDocument();
  });

  it('drops the saved state and looks up again when the target changes', async () => {
    apiMock.findFavouriteId.mockImplementation(async (_type: string, id: string) =>
      id === hotelId ? favouriteId : null,
    );
    const { rerender } = render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-pressed', 'true'));

    rerender(<FavouriteToggle targetType="hotel" targetId={otherHotelId} />);

    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(apiMock.findFavouriteId).toHaveBeenCalledWith('hotel', otherHotelId));
    await waitFor(() => expect(toggle()).not.toBeDisabled());
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  });

  it('uses the host-provided id for a new target', () => {
    const { rerender } = render(
      <FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />,
    );
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');

    rerender(
      <FavouriteToggle targetType="hotel" targetId={otherHotelId} initialFavouriteId={favouriteId} />,
    );

    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(apiMock.findFavouriteId).not.toHaveBeenCalled();
  });

  it('clears the saved state on sign-out and looks up again for the next user', async () => {
    apiMock.findFavouriteId.mockResolvedValueOnce(favouriteId).mockResolvedValueOnce(null);
    const { rerender } = render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-pressed', 'true'));

    authState.user = null;
    rerender(<FavouriteToggle targetType="hotel" targetId={hotelId} />);
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(toggle()).toHaveTextContent('Save');

    authState.user = { id: 'user-2', role: 'user' };
    rerender(<FavouriteToggle targetType="hotel" targetId={hotelId} />);
    await waitFor(() => expect(apiMock.findFavouriteId).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(toggle()).not.toBeDisabled());
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  });

  it('ignores a save that finishes after the target changed', async () => {
    let resolveSave: (value: { id: string }) => void = () => {};
    apiMock.createFavourite.mockReturnValue(
      new Promise((resolve) => {
        resolveSave = resolve;
      }),
    );
    const { rerender } = render(
      <FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />,
    );
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');

    rerender(
      <FavouriteToggle targetType="hotel" targetId={otherHotelId} initialFavouriteId={null} />,
    );
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(toggle()).not.toBeDisabled();

    await act(async () => {
      resolveSave({ id: favouriteId });
    });
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(toastMock.success).not.toHaveBeenCalled();
  });
});
