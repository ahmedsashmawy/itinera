import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { WarningIcon } from '@phosphor-icons/react/dist/ssr';
import { serverApiFetch } from '@/lib/api/server';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ItineraryEditor } from '@/features/itineraries/components/itinerary-editor';
import {
  loadAirports,
  loadPageReferences,
  requireItineraryUser,
} from '@/features/itineraries/server-data';
import type { Itinerary } from '@/features/itineraries/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit itinerary',
};

/**
 * `/itineraries/[id]/edit` — SSR shell. The guard and the first read happen on
 * the server; the editor island owns every subsequent mutation.
 */
export default async function EditItineraryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  await requireItineraryUser(`/itineraries/${id}/edit`);

  // A malformed ObjectId is a 404, not a backend 400 page.
  if (!/^[a-f0-9]{24}$/i.test(id)) {
    notFound();
  }

  const [detail, references, airports] = await Promise.all([
    serverApiFetch<Itinerary>(`/api/itineraries/${encodeURIComponent(id)}`),
    loadPageReferences(),
    loadAirports(),
  ]);

  if (detail.status === 404 || detail.status === 400) {
    notFound();
  }

  if (!detail.ok || !detail.data) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10 sm:px-6 lg:px-8">
        <Alert variant="destructive">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>This itinerary could not load</AlertTitle>
          <AlertDescription>
            {detail.error?.message ?? 'The backend did not answer. Try again in a moment.'}
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link href="/itineraries">Back to my itineraries</Link>
        </Button>
      </div>
    );
  }

  return (
    <ItineraryEditor
      initialItinerary={detail.data}
      cities={references.cities}
      countries={references.countries}
      currencies={references.currencies}
      airports={airports}
    />
  );
}
