import * as React from 'react';
import Link from 'next/link';
import { CompassIcon } from '@phosphor-icons/react/dist/ssr';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export interface EmptyStateProps {
  title: string;
  description: string;
  headingAs?: 'h2' | 'h3' | 'h4';
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * GEN-04: Friendly empty state with clear recovery action across all searches and lists.
 */
export function EmptyState({
  title,
  description,
  headingAs = 'h3',
  actionLabel,
  actionHref,
  onAction,
  icon,
  className,
}: EmptyStateProps) {
  const Heading = headingAs;
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center',
        className,
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-surface-subtle text-primary">
        {icon ?? <CompassIcon aria-hidden="true" weight="duotone" className="size-5" />}
      </div>
      <div className="flex max-w-md flex-col gap-1">
        <Heading className="font-display text-lg font-semibold text-foreground">{title}</Heading>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {actionLabel && actionHref && (
        <Button asChild variant="outline" size="sm" className="mt-1 min-h-11 min-w-11">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      )}
      {actionLabel && !actionHref && onAction && (
        <Button type="button" variant="outline" size="sm" onClick={onAction} className="mt-1 min-h-11 min-w-11">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
