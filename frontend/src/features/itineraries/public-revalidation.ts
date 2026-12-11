'use server';

import { revalidatePath } from 'next/cache';
import { serverApiFetch } from '@/lib/api/server';
import type { Itinerary } from './types';

const objectId = /^[0-9a-f]{24}$/i;

/**
 * ITN-20: `/itineraries/public/[id]` is ISR (60 s). When the owner makes an
 * itinerary private or deletes it, drop the cached page so it stops showing at
 * once. The backend decides: the caller must own it (200), or it must be gone (404).
 */
export async function revalidatePublicItinerary(itineraryId: string): Promise<boolean> {
  if (typeof itineraryId !== 'string' || !objectId.test(itineraryId)) return false;
  const id = itineraryId.toLowerCase();

  const detail = await serverApiFetch<Pick<Itinerary, '_id'>>(`/api/itineraries/${id}`);
  if (detail.status !== 404 && !(detail.ok && detail.data?._id === id)) return false;

  revalidatePath(`/itineraries/public/${id}`);
  return true;
}
