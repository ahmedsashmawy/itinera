import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass as CompassIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl animate-itinera-in flex-col items-start gap-5 px-4 py-24 sm:px-6">
      <div className="flex size-12 items-center justify-center rounded-full bg-surface-subtle text-primary">
        <CompassIcon aria-hidden="true" className="size-6" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold text-foreground">
          Page not found
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Error 404. The link may be mistyped, or the booking, destination or traveler story you
          were after has moved. Start a fresh search instead.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">Back to Itinera</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/flights">Search flights</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/hotels">Search hotels</Link>
        </Button>
      </div>
    </div>
  );
}
