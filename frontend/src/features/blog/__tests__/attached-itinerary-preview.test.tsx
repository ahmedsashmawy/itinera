import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { publicIsrFetch } from '@/lib/api/server';
import { AttachedItineraryPreview } from '../attached-itinerary-preview';

vi.mock('@/lib/api/server', () => ({ publicIsrFetch: vi.fn() }));

const id = '64fbba1f1d8ed9a0d39ed421';
const itinerary = {
  _id: id, title: 'River notes', visibility: 'public', countries: ['EG'], startDate: '2027-12-01',
};

it('shows only public trip metadata with its canonical link', async () => {
  vi.mocked(publicIsrFetch).mockResolvedValue({ ...itinerary, days: [{ notes: 'Unrelated trip detail' }] });
  const html = renderToStaticMarkup(await AttachedItineraryPreview({ id }));
  expect(publicIsrFetch).toHaveBeenCalledWith(`/api/itineraries/public/${id}`);
  expect(html).toContain(`href="/itineraries/public/${id}"`);
  expect(html).toContain('River notes');
  expect(html).toContain('Egypt');
  expect(html).toMatch(/Dec 0?1, 2027/);
  expect(html).not.toContain('Unrelated trip detail');
});

it.each([null, { ...itinerary, visibility: 'private' }, { ...itinerary, _id: 'unrelated' }])(
  'omits the preview when the public endpoint cannot confirm the attachment',
  async (result) => {
    vi.mocked(publicIsrFetch).mockResolvedValue(result);
    expect(await AttachedItineraryPreview({ id })).toBeNull();
  },
);
