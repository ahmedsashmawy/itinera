'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/* Picker triggers are form controls despite being <button>s: aria-invalid is
   intentional here, alongside the described error and data-invalid styling. */
/* eslint-disable jsx-a11y/role-supports-aria-props */

export interface PickerFieldProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
  /** Always-visible label above the value (never a placeholder-as-label). */
  label: string;
  /** Selected value. When empty the placeholder shows in muted ink. */
  value?: React.ReactNode;
  placeholder?: string;
  /** Secondary line under the value: airport name, weekday, cabin… */
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  invalid?: boolean;
  /** Id of the field's visible error message, announced with the trigger. */
  describedBy?: string;
  /** `bar` = segment of the combined search bar; `field` = standalone form control. */
  appearance?: 'bar' | 'field';
}

/**
 * The trigger every picker uses. A button (not a text input) so touch users get
 * a menu, not a keyboard. Label stays visible; the value is the largest text.
 */
export const PickerField = React.forwardRef<HTMLButtonElement, PickerFieldProps>(function PickerField(
  { label, value, placeholder, hint, icon, invalid, describedBy, appearance = 'field', className, ...props },
  ref,
) {
  const empty = value === undefined || value === null || value === '';
  return (
    <button
      ref={ref}
      type="button"
      data-invalid={invalid || undefined}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      aria-haspopup="dialog"
      className={cn(
        'group/field relative flex w-full min-w-0 cursor-pointer items-center gap-3 text-left outline-none transition-[background-color,border-color,box-shadow] duration-150 [transition-timing-function:var(--ease-out)]',
        'focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-55',
        appearance === 'field' &&
          'min-h-14 rounded-xl border border-input bg-card px-3.5 py-2 hover:border-foreground/45 data-[state=open]:border-primary data-[state=open]:ring-1 data-[state=open]:ring-primary',
        appearance === 'bar' &&
          'min-h-16 rounded-xl px-4 py-2.5 hover:bg-surface-subtle data-[state=open]:bg-surface-subtle',
        invalid && 'border-destructive ring-1 ring-destructive',
        className,
      )}
      {...props}
    >
      {icon ? (
        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-5">
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-medium leading-4 text-muted-foreground">{label}</span>
        <span
          className={cn(
            'truncate text-base font-semibold leading-6',
            empty ? 'font-normal text-muted-foreground' : 'text-foreground',
          )}
        >
          {empty ? placeholder : value}
        </span>
        {hint && !empty ? <span className="truncate text-xs leading-4 text-muted-foreground">{hint}</span> : null}
      </span>
    </button>
  );
});
/* eslint-enable jsx-a11y/role-supports-aria-props */
