import Link from 'next/link';
import { CompassIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5 px-4 py-24">
      <div className="flex size-12 items-center justify-center rounded-full bg-surface-subtle text-primary">
        <CompassIcon className="size-6" />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          404 · Page not found
        </span>
        <h1 className="font-display text-3xl font-semibold text-foreground">
          That route could not be found
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          The booking, destination, or story may have moved or is no longer available.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">Back to Meridian</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/flights">Search flights</Link>
        </Button>
      </div>
    </div>
  );
}
