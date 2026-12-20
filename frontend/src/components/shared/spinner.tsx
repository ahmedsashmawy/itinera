import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Inline busy indicator for long-running actions; hide it from assistive tech (the control owns the status). */
export function Spinner({ className }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden="true"
      className={cn('size-4 shrink-0 animate-spin motion-reduce:animate-none', className)}
    />
  );
}
