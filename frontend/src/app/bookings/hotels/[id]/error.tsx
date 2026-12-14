'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function HotelReservationError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Hotel reservation failed to render:', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-20">
      <h1 className="font-display text-2xl font-semibold text-foreground">This reservation hit a snag</h1>
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>Reservation details could not load</AlertTitle>
        <AlertDescription>Your reservation is unchanged. Try again, or go back to your bookings.</AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/bookings">My bookings</Link>
        </Button>
      </div>
    </div>
  );
}
