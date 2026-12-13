'use client';

import * as React from 'react';
import { EyeSlashIcon } from '@phosphor-icons/react';
import { EyeIcon } from '@/components/icons/eye-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { cn } from '@/lib/utils';
import { Input, type InputProps } from '@/components/ui/input';

export type PasswordInputProps = Omit<InputProps, 'type'>;

/**
 * Accessible password input with a reveal toggle for WCAG 2.2 Accessible Authentication.
 */
export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, disabled, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    const { ref: eyeRef, triggerProps: eyeTriggerProps } = useIconTrigger();

    return (
      <div className="relative">
        <Input
          ref={ref}
          type={visible ? 'text' : 'password'}
          disabled={disabled}
          className={cn('pr-12', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"
          {...eyeTriggerProps}
        >
          {visible ? (
            <EyeSlashIcon aria-hidden="true" className="size-4" />
          ) : (
            <EyeIcon
              ref={eyeRef}
              trigger="manual"
              size={16}
              strokeWidth={1.65}
              aria-hidden="true"
              className="size-4"
            />
          )}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = 'PasswordInput';
