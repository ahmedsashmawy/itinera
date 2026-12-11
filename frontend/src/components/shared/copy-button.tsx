'use client';

import * as React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckIcon } from '@phosphor-icons/react';
import { CopyIcon } from '@/components/icons/copy-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';

export interface CopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  successMessage?: string;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
  ariaLabel?: string;
}

/**
 * Tactile copy-to-clipboard button with subtle blur/scale morph between Copy and Check icons.
 */
export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  successMessage = 'Copied to clipboard.',
  variant = 'outline',
  size = 'default',
  className,
  ariaLabel,
}: CopyButtonProps) {
  const shouldReduceMotion = useReducedMotion();
  const { ref: copyRef, triggerProps: copyTriggerProps } = useIconTrigger();
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 2000);
      toast.success(successMessage, { id: 'meridian-clipboard-copy' });
    } catch {
      toast.error('Could not access clipboard. Copy manually instead.', {
        id: 'meridian-clipboard-copy',
      });
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      aria-label={ariaLabel}
      onClick={handleCopy}
      {...copyTriggerProps}
    >
      <span className="relative inline-flex items-center justify-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={copied ? 'copied' : 'copy'}
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.94, filter: 'blur(2px)' }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, filter: 'blur(0px)' }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.94, filter: 'blur(2px)' }
            }
            transition={{ duration: shouldReduceMotion ? 0.12 : 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="inline-flex items-center gap-1.5"
          >
            {copied ? (
              <>
                <CheckIcon aria-hidden="true" weight="bold" className="size-4 text-status-confirmed" />
                <span>{copiedLabel}</span>
              </>
            ) : (
              <>
                <CopyIcon
                  ref={copyRef}
                  trigger="manual"
                  size={16}
                  strokeWidth={1.65}
                  aria-hidden="true"
                  className="size-4"
                />
                <span>{label}</span>
              </>
            )}
          </motion.span>
        </AnimatePresence>
      </span>
    </Button>
  );
}
