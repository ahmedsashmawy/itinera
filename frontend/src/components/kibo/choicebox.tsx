'use client';

import * as React from 'react';
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';
import { CircleCheck as CheckCircleIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ChoiceboxItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  meta?: string;
  disabled?: boolean;
}

export interface KiboChoiceboxProps {
  items: ChoiceboxItem[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Accessible option-card selector for cabin classes, room picks, and policies.
 */
export function KiboChoicebox({
  items,
  value,
  onChange,
  ariaLabel = 'Choose option',
  className,
}: KiboChoiceboxProps) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      onValueChange={onChange}
      aria-label={ariaLabel}
      className={cn('grid gap-3', className)}
    >
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <RadioGroupPrimitive.Item
            key={item.id}
            value={item.id}
            disabled={item.disabled}
            className={cn(
              'flex w-full cursor-pointer items-start justify-between gap-4 rounded-xl border p-4 text-left transition-[border-color,background-color,transform] duration-150 [transition-timing-function:var(--ease-out)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
              selected
                ? 'border-primary bg-surface-subtle/70 ring-1 ring-primary'
                : 'border-border bg-card hover:border-foreground/30',
            )}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{item.title}</span>
                {item.subtitle && (
                  <span className="font-mono text-xs text-muted-foreground">{item.subtitle}</span>
                )}
              </div>
              {item.description && (
                <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {item.meta && (
                <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                  {item.meta}
                </span>
              )}
              <CheckCircleIcon
                aria-hidden="true"
                fill={selected ? "currentColor" : "none"}
                className={cn(
                  'size-4.5 transition-opacity',
                  selected ? 'text-primary opacity-100' : 'text-muted-foreground/35 opacity-60',
                )}
              />
            </div>
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroupPrimitive.Root>
  );
}
