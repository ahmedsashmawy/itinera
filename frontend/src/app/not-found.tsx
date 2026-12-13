import type { Metadata } from 'next';
import Link from 'next/link';
import { CompassIcon } from '@phosphor-icons/react/dist/ssr';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5 px-4 py-24 sm:px-6">
      <div className="flex size-12 items-center justify-center rounded-full bg-surface-subtle text-primary">
        <CompassIcon aria-hidden="true" weight="duotone" className="size-6" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold text-foreground">
          This page is not on the map
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Error 404 — the link may be mistyped, or the booking, destination or traveler story you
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
