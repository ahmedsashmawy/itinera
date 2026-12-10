import Link from 'next/link';
import { LockKeyIcon } from '@phosphor-icons/react/dist/ssr';
import { Button } from '@/components/ui/button';

/** Server-rendered notice for a signed-in account whose role cannot open this page. */
export function AccessNotice({ title, description }: { title: string; description: string }) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-surface-subtle text-primary">
        <LockKeyIcon aria-hidden="true" weight="duotone" className="size-6" />
      </span>
      <h1 className="font-display text-2xl font-semibold text-foreground text-balance">{title}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      <Button asChild variant="outline">
        <Link href="/">Back to home</Link>
      </Button>
    </div>
  );
}
