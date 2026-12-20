'use client';

import * as React from 'react';
import { Star as StarIcon } from 'lucide-react';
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
  const buttonRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const activeValue = hovered ?? value;
  const focusTarget = value >= 1 && value <= max ? Math.round(value) : 1;

  const moveSelection = (nextStar: number) => {
    onChange?.(nextStar);
    buttonRefs.current[nextStar - 1]?.focus();
  };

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
              aria-hidden="true"
              fill={filled ? "currentColor" : "none"}
              className={cn(
                'size-4 transition-colors',
                filled ? 'text-accent' : 'text-muted-foreground/40',
              )}
            />
          );
        }

        return (
          <button
            key={star}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star === 1 ? '' : 's'}`}
            tabIndex={star === focusTarget ? 0 : -1}
            onMouseEnter={() => setHovered(star)}
            onClick={() => onChange?.(star)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
                event.preventDefault();
                moveSelection(star >= max ? 1 : star + 1);
              } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
                event.preventDefault();
                moveSelection(star <= 1 ? max : star - 1);
              } else if (event.key === 'Home') {
                event.preventDefault();
                moveSelection(1);
              } else if (event.key === 'End') {
                event.preventDefault();
                moveSelection(max);
              }
            }}
            className="relative inline-flex size-9 cursor-pointer items-center justify-center rounded-xs transition-transform duration-150 [transition-timing-function:var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:hover:scale-110 active:scale-90 motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-ring before:absolute before:-inset-1 before:content-['']"
          >
            <StarIcon
              aria-hidden="true"
              fill={filled ? "currentColor" : "none"}
              className={cn(
                'size-5 transition-colors',
                filled ? 'text-accent' : 'text-muted-foreground/45 hover:text-accent/70',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
