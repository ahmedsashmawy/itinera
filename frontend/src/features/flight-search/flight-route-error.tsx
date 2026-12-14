'use client';

import * as React from 'react';
import Link from 'next/link';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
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

/** Shared boundary body for the `/flights`, `/flights/book` and `/flights/[id]` routes. */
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
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-16 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground text-balance">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p>
      </header>

      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>What happened</AlertTitle>
        <AlertDescription>{error.message || description}</AlertDescription>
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
