import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const statusVariants = cva(
  'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
  {
    variants: {
      tone: {
        neutral: 'border-border bg-surface-subtle text-muted-foreground',
        confirmed: 'border-status-confirmed-border bg-status-confirmed-bg text-status-confirmed',
        pending: 'border-status-pending-border bg-status-pending-bg text-status-pending',
        danger: 'border-status-danger-border bg-status-danger-bg text-status-danger',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

const dotColors: Record<NonNullable<VariantProps<typeof statusVariants>['tone']>, string> = {
  neutral: 'bg-muted-foreground',
  confirmed: 'bg-status-confirmed',
  pending: 'bg-status-pending',
  danger: 'bg-status-danger',
};

export interface KiboStatusProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusVariants> {
  label: string;
}

export function KiboStatus({ label, tone = 'neutral', className, ...props }: KiboStatusProps) {
  const safeTone = tone ?? 'neutral';
  return (
    <span className={cn(statusVariants({ tone: safeTone }), className)} {...props}>
      <span className={cn('size-1.5 rounded-full', dotColors[safeTone])} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
