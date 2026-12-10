'use client';

import { ItinerariesErrorState } from '@/features/itineraries/components/itineraries-error-state';

export default function EditItineraryError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ItinerariesErrorState error={error} reset={reset} heading="The editor could not load" />
  );
}
