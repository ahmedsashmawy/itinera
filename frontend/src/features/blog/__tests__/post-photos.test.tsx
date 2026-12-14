import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ImageUploadFieldProps } from '@/features/media/image-upload-field';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { refreshPostPhotos } from '../post-actions';
import { PostPhotos } from '../post-photos';

vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => ({ redirectToLogin: vi.fn() }) }));
vi.mock('../post-actions', () => ({ refreshPostPhotos: vi.fn() }));
vi.mock('@/features/media/image-upload-field', () => ({
  ImageUploadField: ({ existingCount, onUploaded }: ImageUploadFieldProps) => (
    <button onClick={() => onUploaded({
      url: '/uploads/new.png', images: ['/uploads/elsewhere.png', '/uploads/new.png'],
    })}>Upload photo ({existingCount})</button>
  ),
}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(refreshPostPhotos).mockResolvedValue(undefined);
});
afterEach(cleanup);

function displayedImages() {
  return screen.getAllByRole<HTMLImageElement>('img').map((image) => {
    const url = new URL(image.src);
    return url.searchParams.get('url') ?? url.pathname;
  });
}

it('uses the complete upload response even if a photo was removed in another tab', () => {
  render(<PostPhotos postId="post" initialImages={['/uploads/old.png']} />);
  fireEvent.click(screen.getByRole('button', { name: 'Upload photo (1)' }));
  expect(displayedImages()).toEqual([
    '/uploads/elsewhere.png', '/uploads/new.png',
  ]);
  expect(screen.getByRole('button', { name: 'Upload photo (2)' })).toBeEnabled();
  expect(refreshPostPhotos).toHaveBeenCalledWith('post');
});

it('handles literal percent signs, keeps the dialog while pending and adopts the confirmed removal list when gallery refresh fails', async () => {
  let finish!: (value: { images: string[] }) => void;
  vi.mocked(apiFetch).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  vi.mocked(refreshPostPhotos).mockRejectedValue(new Error('Refresh unavailable'));
  render(<PostPhotos postId="post" initialImages={['/uploads/bad%name.png', '/uploads/old.png']} />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  const dialog = screen.getByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove photo' }));
  expect(apiFetch).toHaveBeenCalledWith('/api/posts/post/images/bad%25name.png', { method: 'DELETE' });
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Keep photo' })).toBeDisabled();
  finish({ images: ['/uploads/new-from-other-tab.png'] });
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(displayedImages()).toEqual(['/uploads/new-from-other-tab.png']);
  expect(await screen.findByRole('alert')).toHaveTextContent('Your photo change was saved');
  expect(apiFetch).toHaveBeenCalledOnce();
  expect(refreshPostPhotos).toHaveBeenCalledOnce();
});

it('decodes an encoded basename once before putting it in the deletion URL', async () => {
  vi.mocked(apiFetch).mockResolvedValueOnce({ images: [] });
  render(<PostPhotos postId="post" initialImages={['/uploads/train%20ride.png']} />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove photo' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(apiFetch).toHaveBeenCalledExactlyOnceWith('/api/posts/post/images/train%20ride.png', { method: 'DELETE' });
});

it('falls back to the exact stored URL when Nest cannot match a legacy encoded basename', async () => {
  vi.mocked(apiFetch)
    .mockRejectedValueOnce(new ApiRequestError({ statusCode: 404, error: 'NOT_FOUND', message: 'Image not found.' }))
    .mockResolvedValueOnce({ images: [] });
  const url = 'https://media.example/uploads/train%20ride.png';
  render(<PostPhotos postId="post" initialImages={[url]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove photo' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(apiFetch).toHaveBeenNthCalledWith(1, '/api/posts/post/images/train%20ride.png', { method: 'DELETE' });
  expect(apiFetch).toHaveBeenNthCalledWith(2, `/api/posts/post/images/${encodeURIComponent(url)}`, { method: 'DELETE' });
  expect(screen.queryByRole('img')).toBeNull();
});
