'use client';

import * as React from 'react';
import { StarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface KiboRatingProps {
  value: number;
  onChange?: (value: number) => void;
  max?: number;
  readOnly?: boolean;
  label?: string;
  className?: string;
}

export function KiboRating({
  value,
  onChange,
  max = 5,
  readOnly = false,
  label = 'Rating',
  className,
}: KiboRatingProps) {
  const [hovered, setHovered] = React.useState<number | null>(null);
  const activeValue = hovered ?? value;

  return (
    <div
      className={cn('inline-flex items-center gap-1', className)}
      role={readOnly ? 'img' : 'radiogroup'}
      aria-label={`${label}: ${value} out of ${max} stars`}
      onMouseLeave={() => setHovered(null)}
    >
      {Array.from({ length: max }, (_, idx) => {
        const star = idx + 1;
        const filled = star <= Math.round(activeValue);
        if (readOnly) {
          return (
            <StarIcon
              key={star}
              className={cn(
                'size-4 transition-colors',
                filled ? 'fill-accent text-accent' : 'text-muted-foreground/40',
              )}
            />
          );
        }

        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star === 1 ? '' : 's'}`}
            onMouseEnter={() => setHovered(star)}
            onClick={() => onChange?.(star)}
            className="cursor-pointer rounded-xs p-0.5 transition-transform duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <StarIcon
              className={cn(
                'size-5 transition-colors',
                filled ? 'fill-accent text-accent' : 'text-muted-foreground/45 hover:text-accent/70',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
