'use client';

import * as React from 'react';
import { MinusIcon, PlusIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  /** Lower bound. Defaults to 0. */
  min?: number;
  /** Upper bound. Defaults to 99. */
  max?: number;
  /** Distance one step moves. Defaults to 1. */
  step?: number;
  /** Accessible name, e.g. 'Adults'. */
  label: string;
  /** Accessible description read together with the control. */
  description?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  /** Title shown on the decrement button when a rule blocks it. */
  decrementDisabledReason?: string;
  /** Title shown on the increment button when a rule blocks it. */
  incrementDisabledReason?: string;
  id?: string;
  /** Hidden input name so the value submits with a form. */
  name?: string;
}

/**
 * `DESIGN.md` "Small counts": a single −/value/+ control with `spinbutton`
 * semantics. One tab stop; the arrow, Home/End and Page keys move the value.
 * Clicking a button never auto-repeats.
 */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  label,
  description,
  size = 'md',
  disabled = false,
  decrementDisabledReason,
  incrementDisabledReason,
  id,
  name,
}: StepperProps) {
  const reactId = React.useId();
  const descriptionId = description ? `${reactId}-description` : undefined;
  const decrementDisabled = disabled || value <= min;
  const incrementDisabled = disabled || value >= max;

  const commit = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next));
    if (clamped !== value) onChange(clamped);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowRight':
        event.preventDefault();
        commit(value + step);
        break;
      case 'ArrowDown':
      case 'ArrowLeft':
        event.preventDefault();
        commit(value - step);
        break;
      case 'Home':
        event.preventDefault();
        commit(min);
        break;
      case 'End':
        event.preventDefault();
        commit(max);
        break;
      case 'PageUp':
        event.preventDefault();
        commit(value + step * 5);
        break;
      case 'PageDown':
        event.preventDefault();
        commit(value - step * 5);
        break;
      default:
        break;
    }
  };

  const buttonSize = size === 'sm' ? 'size-11 sm:size-8' : 'size-11 sm:size-10';
  const iconSize = size === 'sm' ? 'size-3.5' : 'size-4';
  const buttonClass = cn(
    'inline-flex shrink-0 items-center justify-center rounded-full border border-input bg-card text-foreground transition-colors duration-150 [transition-timing-function:var(--ease-out)] hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-card',
    buttonSize,
  );

  return (
    <div
      id={id}
      role="spinbutton"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-disabled={disabled || undefined}
      aria-describedby={descriptionId}
      onKeyDown={handleKeyDown}
      className="inline-flex items-center gap-2"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Decrease ${label}`}
        title={decrementDisabled ? decrementDisabledReason : undefined}
        disabled={decrementDisabled}
        onClick={() => commit(value - step)}
        className={buttonClass}
      >
        <MinusIcon aria-hidden="true" className={iconSize} />
      </button>
      <span
        aria-live="polite"
        className="min-w-8 text-center font-display text-lg font-semibold tabular-nums text-foreground"
      >
        {value}
      </span>
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Increase ${label}`}
        title={incrementDisabled ? incrementDisabledReason : undefined}
        disabled={incrementDisabled}
        onClick={() => commit(value + step)}
        className={buttonClass}
      >
        <PlusIcon aria-hidden="true" className={iconSize} />
      </button>
      {description ? (
        <span id={descriptionId} className="sr-only">
          {description}
        </span>
      ) : null}
      {name ? <input type="hidden" name={name} value={value} readOnly /> : null}
    </div>
  );
}
