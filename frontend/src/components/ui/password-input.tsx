'use client';

import * as React from 'react';
import { EyeOff as EyeSlashIcon } from 'lucide-react';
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
          className={cn('pr-10', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-[background-color,color,transform] duration-150 [transition-timing-function:var(--ease-out)] active:scale-[0.94] motion-reduce:active:scale-100 hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 after:absolute after:-inset-1.5 after:content-[''] sm:after:inset-0"
          {...eyeTriggerProps}
        >
          {visible ? (
            <EyeSlashIcon aria-hidden="true" className="size-4" />
          ) : (
            <EyeIcon
              ref={eyeRef}
              size={16}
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
