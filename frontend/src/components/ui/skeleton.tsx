import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  delayMs?: number;
}

export function Skeleton({
  className,
  delayMs,
  style,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('meridian-skeleton rounded-md', className)}
      style={
        delayMs
          ? ({ '--skeleton-delay': `${delayMs}ms`, ...style } as React.CSSProperties)
          : style
      }
      {...props}
    />
  );
}
