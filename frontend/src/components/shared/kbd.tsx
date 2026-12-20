import * as React from 'react';
import { cn } from '@/lib/utils';

/** Keyboard shortcut hint styled with semantic tokens. */
export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        'inline-flex items-center rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
