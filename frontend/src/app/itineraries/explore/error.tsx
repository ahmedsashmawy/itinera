'use client';

import { ItinerariesErrorState } from '@/features/itineraries/components/itineraries-error-state';

export default function ExploreItinerariesError({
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
      heading="Public itineraries could not load"
    />
  );
}
