import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { PostComposer } from '../post-composer';
import type { ComposerPost } from '../authoring-types';
import { savePost, savePostItinerary } from '../post-actions';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));
vi.mock('../post-actions', () => ({ savePost: vi.fn(), savePostItinerary: vi.fn() }));
vi.mock('../delete-post-button', () => ({ DeletePostButton: () => null }));
vi.mock('../post-photos', () => ({ PostPhotos: () => null }));
vi.mock('../itinerary-picker', () => ({
  ItineraryPicker: ({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) => (
    <select aria-label="Attached itinerary" value={value ?? ''} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">None</option><option value="trip">Trip</option>
    </select>
  ),
}));

const post: ComposerPost = {
  id: 'post', title: 'Aswan', body: 'Old notes.', tags: [], status: 'draft', images: [], itineraryId: null,
};
const failure = {
  ok: false as const, error: { statusCode: 503, error: 'INTERNAL', message: 'Could not save.', details: [] },
};
function editAndPublish() {
  fireEvent.change(screen.getByLabelText('Post text'), { target: { value: 'Edited notes.' } });
  fireEvent.change(screen.getByLabelText('Attached itinerary'), { target: { value: 'trip' } });
  fireEvent.click(screen.getByLabelText('Visibility'));
  fireEvent.click(screen.getByRole('option', { name: 'Published' }));
  fireEvent.click(screen.getByRole('button', { name: 'Publish post' }));
}
beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
  Element.prototype.scrollIntoView ??= () => {};
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(savePost).mockResolvedValue({ ok: true, data: { id: post.id } });
  vi.mocked(savePostItinerary).mockResolvedValue({ ok: true, data: { itineraryId: 'trip' } });
});
afterEach(cleanup);

it('saves a pending itinerary before publishing post edits and leaving the editor', async () => {
  render(<PostComposer post={post} />);
  editAndPublish();
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/blog/mine'));
  expect(savePostItinerary).toHaveBeenCalledWith(post.id, 'trip');
  expect(savePost).toHaveBeenCalledWith(post.id, {
    title: post.title, body: 'Edited notes.', tags: [], status: 'published',
  }, null);
  expect(vi.mocked(savePostItinerary).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(savePost).mock.invocationCallOrder[0]);
  expect(toast.success).toHaveBeenCalledOnce();
});

it('keeps selected itinerary and text after a rejected attachment, then saves both on retry', async () => {
  vi.mocked(savePostItinerary).mockResolvedValueOnce(failure);
  render(<PostComposer post={post} />);
  editAndPublish();
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save.');
  expect(screen.getByLabelText('Post text')).toHaveValue('Edited notes.');
  expect(screen.getByLabelText('Attached itinerary')).toHaveValue('trip');
  expect(savePost).not.toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
  expect(toast.success).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Publish post' }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/blog/mine'));
  expect(savePostItinerary).toHaveBeenCalledTimes(2);
  expect(savePost).toHaveBeenCalledOnce();
});

it('retains the confirmed attachment when a subsequent text save fails, and retries only the text', async () => {
  vi.mocked(savePost).mockResolvedValueOnce(failure);
  render(<PostComposer post={post} />);
  editAndPublish();
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save.');
  expect(screen.getByLabelText('Post text')).toHaveValue('Edited notes.');
  expect(screen.getByLabelText('Attached itinerary')).toHaveValue('trip');
  expect(router.push).not.toHaveBeenCalled();
  expect(toast.success).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Publish post' }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/blog/mine'));
  expect(savePostItinerary).toHaveBeenCalledOnce();
  expect(savePost).toHaveBeenCalledTimes(2);
});

it('preserves a new draft after session expiry and creates it with the itinerary when the author retries', async () => {
  vi.mocked(savePost).mockResolvedValueOnce({ ok: false, error: {
    statusCode: 401, error: 'AUTH_REQUIRED', message: 'Sign in.', details: [],
  } });
  render(<PostComposer />);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Train ride' } });
  fireEvent.change(screen.getByLabelText('Post text'), { target: { value: 'The trip.' } });
  fireEvent.change(screen.getByLabelText('Attached itinerary'), { target: { value: 'trip' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  const login = await screen.findByRole('link', { name: 'Sign in in a new tab' });
  expect(login).toHaveAttribute('target', '_blank');
  expect(login).toHaveAttribute('href', '/login');
  expect(router.push).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Post text')).toHaveValue('The trip.');
  expect(screen.getByLabelText('Attached itinerary')).toHaveValue('trip');
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/blog/post/edit'));
  expect(savePost).toHaveBeenLastCalledWith(null, {
    title: 'Train ride', body: 'The trip.', tags: [], status: 'draft',
  }, 'trip');
  expect(savePostItinerary).not.toHaveBeenCalled();
});
