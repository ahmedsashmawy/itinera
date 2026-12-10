import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  user: null as null | { role: 'user' | 'moderator' | 'admin' },
  isLoading: false,
  redirectToLogin: vi.fn(),
}));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));

vi.mock('../api', () => apiMock);
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authState }));
vi.mock('sonner', () => ({ toast: toastMock }));

const hotelId = '674a1f0e8b3c2a0012ab34cd';
const favouriteId = '674a1f0e8b3c2a0012ab34e0';

function apiError(statusCode: number, error: string, message = 'Request failed.') {
  return new ApiRequestError({ statusCode, error, message, details: [] });
}

describe('FavouriteToggle', () => {
  beforeEach(() => {
    Object.values(apiMock).forEach((fn) => fn.mockReset());
    Object.values(toastMock).forEach((fn) => fn.mockReset());
    authState.redirectToLogin.mockReset();
    authState.user = { role: 'user' };
    authState.isLoading = false;
  });

  afterEach(cleanup);

  it('sends guests to sign in (ACC-10) without calling the API', () => {
    authState.user = null;
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(authState.redirectToLogin).toHaveBeenCalledTimes(1);
    expect(apiMock.findFavouriteId).not.toHaveBeenCalled();
    expect(apiMock.createFavourite).not.toHaveBeenCalled();
  });

  it('looks up the saved state and removes by the favourite record id, not targetId', async () => {
    apiMock.findFavouriteId.mockResolvedValue(favouriteId);
    apiMock.deleteFavourite.mockResolvedValue({ id: favouriteId, deleted: true });
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);

    const button = await screen.findByRole('button', { name: /saved/i });
    expect(apiMock.findFavouriteId).toHaveBeenCalledWith('hotel', hotelId);
    expect(button).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(button);

    await waitFor(() => expect(apiMock.deleteFavourite).toHaveBeenCalledWith(favouriteId));
    expect(apiMock.deleteFavourite).not.toHaveBeenCalledWith(hotelId);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /save/i })).toHaveAttribute('aria-pressed', 'false'),
    );
  });

  it('saves with { targetType, targetId } and keeps the returned favourite id', async () => {
    apiMock.createFavourite.mockResolvedValue({ id: favouriteId });
    apiMock.deleteFavourite.mockResolvedValue({ id: favouriteId, deleted: true });
    render(<FavouriteToggle targetType="itinerary" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(apiMock.createFavourite).toHaveBeenCalledWith('itinerary', hotelId));
    expect(apiMock.findFavouriteId).not.toHaveBeenCalled();

    const saved = await screen.findByRole('button', { name: /saved/i });
    await waitFor(() => expect(saved).not.toBeDisabled());
    fireEvent.click(saved);
    await waitFor(() => expect(apiMock.deleteFavourite).toHaveBeenCalledWith(favouriteId));
  });

  it('treats 409 DUPLICATE as already saved and recovers the record id', async () => {
    apiMock.createFavourite.mockRejectedValue(apiError(409, 'DUPLICATE', 'Already in your favourites.'));
    apiMock.findFavouriteId.mockResolvedValue(favouriteId);
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => expect(apiMock.findFavouriteId).toHaveBeenCalledWith('hotel', hotelId));
    expect(await screen.findByRole('button', { name: /saved/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(toastMock.error).not.toHaveBeenCalled();
    expect(toastMock.info).toHaveBeenCalled();
  });

  it('rolls back the optimistic save and explains a 404', async () => {
    apiMock.createFavourite.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Hotel not found.'));
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('This hotel can no longer be saved.'));
    expect(screen.getByRole('button', { name: /save/i })).toHaveAttribute('aria-pressed', 'false');
  });

  it('sends an expired session to sign in', async () => {
    apiMock.createFavourite.mockRejectedValue(apiError(401, 'AUTH_REQUIRED'));
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} initialFavouriteId={null} />);

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => expect(authState.redirectToLogin).toHaveBeenCalledTimes(1));
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it('is disabled with a reason for moderators and admins', () => {
    authState.user = { role: 'moderator' };
    render(<FavouriteToggle targetType="hotel" targetId={hotelId} />);

    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
    expect(screen.getByText('Favourites are for traveller accounts.')).toBeInTheDocument();
    expect(apiMock.findFavouriteId).not.toHaveBeenCalled();
  });
});
