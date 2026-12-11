import Link from 'next/link';
import { BuildingsIcon } from '@phosphor-icons/react/dist/ssr';
import { Button } from '@/components/ui/button';

export default function HotelNotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5 px-4 py-16 sm:px-6">
      <div className="flex size-12 items-center justify-center rounded-full bg-surface-subtle text-primary">
        <BuildingsIcon aria-hidden="true" weight="duotone" className="size-6" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold text-foreground">Hotel not found</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          This hotel link is not valid or the hotel is no longer listed.
        </p>
      </div>
      <Button asChild>
        <Link href="/hotels">Search hotels</Link>
      </Button>
    </div>
  );
}
