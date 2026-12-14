'use client';

import NumberFlow from '@number-flow/react';
import { Minus as MinusIcon, Plus as PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CountStepperProps {
  id: string;
  /** id of the visible label element that names this group. */
  labelId: string;
  /** Lower-case noun used in the +/- button names, e.g. "guests". */
  noun: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}

/**
 * Keyboard-reachable +/- counter for guests, rooms, adults and children.
 * The live region announces the new count after each press.
 */
export function CountStepper({
  id,
  labelId,
  noun,
  value,
  min,
  max,
  onChange,
  invalid = false,
  describedBy,
  className,
}: CountStepperProps) {
  return (
    <div
      id={id}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      className={cn(
        'flex h-10 w-full min-w-0 items-center justify-between rounded-md border bg-card px-0.5 shadow-2xs',
        invalid ? 'border-status-danger' : 'border-input',
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Fewer ${noun}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="size-9 rounded-sm"
      >
        <MinusIcon aria-hidden="true" className="size-3.5" />
      </Button>
      <span className="font-mono text-sm font-semibold text-foreground tabular-nums" aria-hidden="true">
        <NumberFlow value={value} format={{ useGrouping: false }} respectMotionPreference />
      </span>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {value} {noun}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`More ${noun}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="size-9 rounded-sm"
      >
        <PlusIcon aria-hidden="true" className="size-3.5" />
      </Button>
    </div>
  );
}
