'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Route boundary caught:', error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-20 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-semibold text-foreground">
          This page hit a snag
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nothing was booked or changed. Retrying clears most transient problems; if it does not,
          start a fresh search.
        </p>
      </div>
      <Alert variant="destructive">
        <AlertTitle>Error details</AlertTitle>
        <AlertDescription>
          {error.message || 'An unexpected error occurred while loading this view.'}
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/flights">Search flights</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/hotels">Search hotels</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </div>
  );
}
