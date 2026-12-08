'use client';

import { ItinerariesErrorState } from '@/features/itineraries/components/itineraries-error-state';

export default function NewItineraryError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ItinerariesErrorState
      error={error}
      reset={reset}
      heading="The new itinerary form could not load"
    />
  );
}
