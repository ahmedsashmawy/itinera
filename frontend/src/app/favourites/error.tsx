'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function FavouritesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Favourites boundary caught:', error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-16 sm:px-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-2xl font-semibold text-foreground">
          Your favourites could not be loaded
        </h1>
        <p className="text-sm text-muted-foreground">
          Nothing was removed from your list. Try again, or come back in a moment.
        </p>
      </div>
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>Favourites are unavailable</AlertTitle>
        <AlertDescription>
          {error.message || 'An unexpected error occurred while loading your favourites.'}
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => reset()}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </div>
  );
}
