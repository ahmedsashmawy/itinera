'use client';

import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export interface AdminRouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  backHref?: string;
  backLabel?: string;
}

/** Shared client recovery boundary for P2 admin and notifications routes. */
export function AdminRouteError({
  error,
  reset,
  backHref = '/admin',
  backLabel = 'Back to admin console',
}: AdminRouteErrorProps) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-16 sm:px-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-2xl font-semibold text-foreground">
          This view could not be loaded
        </h1>
        <p className="text-sm text-muted-foreground">
          Nothing was changed. Try again, or return to a safe page.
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
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
