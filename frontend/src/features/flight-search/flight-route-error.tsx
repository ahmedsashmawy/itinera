'use client';

import * as React from 'react';
import Link from 'next/link';
import { WarningCircleIcon } from '@phosphor-icons/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export interface FlightRouteErrorProps {
  title: string;
  description: string;
  error: Error & { digest?: string };
  reset: () => void;
  backHref?: string;
  backLabel?: string;
}

/** Shared boundary body for the `/flights` and `/flights/book` routes. */
export function FlightRouteError({
  title,
  description,
  error,
  reset,
  backHref = '/flights',
  backLabel = 'Back to flight search',
}: FlightRouteErrorProps) {
  React.useEffect(() => {
    console.error('Flight route boundary caught:', error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-16">
      <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>What happened</AlertTitle>
        <AlertDescription>
          {error.message || description}
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
