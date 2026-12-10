'use client';

import { FlightRouteError } from '@/features/flight-search/flight-route-error';

export default function FlightsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <FlightRouteError
      title="Flight search interrupted"
      description="The search could not be completed. Try again or start a new search."
      error={error}
      reset={reset}
      backHref="/flights"
      backLabel="Back to flight search"
    />
  );
}
