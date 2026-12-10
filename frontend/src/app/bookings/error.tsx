'use client';

import { BookingsErrorState } from '@/features/flight-bookings/bookings-error-state';

export default function BookingsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <BookingsErrorState
      error={error}
      reset={reset}
      heading="Bookings could not load"
      backHref="/bookings"
    />
  );
}
