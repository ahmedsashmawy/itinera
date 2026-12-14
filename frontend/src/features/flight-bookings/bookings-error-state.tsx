'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

/** Shared GEN-04 error recovery for both `/bookings` route boundaries. */
export function BookingsErrorState({
  error,
  reset,
  heading,
  backHref,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  heading: string;
  backHref: string;
}) {
  useEffect(() => {
    console.error('Bookings route boundary caught:', error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-20 sm:px-6">
      <h1 className="font-display text-2xl font-semibold text-foreground">{heading}</h1>
      <Alert variant="destructive">
        <AlertTitle>Error details</AlertTitle>
        <AlertDescription>
          {error.message || 'An unexpected error occurred while loading this booking.'}
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to bookings</Link>
        </Button>
      </div>
    </div>
  );
}
