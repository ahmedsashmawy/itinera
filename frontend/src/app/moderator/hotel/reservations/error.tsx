'use client';

import { HotelWorkspaceError } from '@/features/hotel-moderator/workspace-error';

export default function HotelReservationsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <HotelWorkspaceError
      error={error}
      reset={reset}
      heading="Reservations could not load"
      description="The reservation list is unavailable right now. Your filters are still in the address bar; try again in a moment."
    />
  );
}
