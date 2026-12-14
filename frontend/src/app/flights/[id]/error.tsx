'use client';

import { FlightRouteError } from '@/features/flight-search/flight-route-error';

export default function FlightDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <FlightRouteError
      title="This flight could not load"
      description="The flight details are temporarily unavailable. Try again or start a new search."
      error={error}
      reset={reset}
      backHref="/flights"
      backLabel="Back to flight search"
    />
  );
}
