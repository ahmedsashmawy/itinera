'use client';

import { FlightRouteError } from '@/features/flight-search/flight-route-error';

export default function BookFlightError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <FlightRouteError
      title="Booking interrupted"
      description="The booking page could not be loaded. Try again or start a new search."
      error={error}
      reset={reset}
      backHref="/flights"
      backLabel="Back to flight search"
    />
  );
}
