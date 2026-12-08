'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function AuditLogsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-16">
      <h1 className="font-display text-2xl font-semibold text-foreground">
        Audit log could not be loaded
      </h1>
      <Alert variant="destructive">
        <AlertTitle>Error details</AlertTitle>
        <AlertDescription>{error.message || 'An unexpected error occurred.'}</AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={reset}>Try again</Button>
        <Button asChild variant="outline"><Link href="/admin">Back to admin console</Link></Button>
      </div>
    </div>
  );
}
