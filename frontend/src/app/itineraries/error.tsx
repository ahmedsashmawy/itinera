'use client';

import { ItinerariesErrorState } from '@/features/itineraries/components/itineraries-error-state';

export default function ItinerariesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ItinerariesErrorState error={error} reset={reset} heading="Itineraries could not load" />;
}
