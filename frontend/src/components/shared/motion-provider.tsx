'use client';

import * as React from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';
import {
  CircleCheck as CheckCircleIcon,
  Info as InfoIcon,
  LoaderCircle as SpinnerGapIcon,
  CircleAlert as WarningCircleIcon,
  TriangleAlert as WarningIcon,
} from 'lucide-react';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useTheme } from '@/lib/theme/theme-context';

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={() => import('./motion-features').then((mod) => mod.default)} strict>
        <TooltipProvider delayDuration={300} skipDelayDuration={300}>
          {children}
          <Toaster
            position="bottom-right"
            theme={resolvedTheme}
            richColors
            closeButton
            offset={20}
            mobileOffset={16}
            icons={{
              success: <CheckCircleIcon aria-hidden="true" fill="currentColor" className="size-4 text-status-confirmed" />,
              warning: <WarningIcon aria-hidden="true" fill="currentColor" className="size-4 text-status-pending" />,
              error: <WarningCircleIcon aria-hidden="true" fill="currentColor" className="size-4 text-status-danger" />,
              info: <InfoIcon aria-hidden="true" className="size-4 text-primary" />,
              loading: <SpinnerGapIcon aria-hidden="true" className="size-4 animate-spin text-primary" />,
            }}
            toastOptions={{
              style: {
                '--normal-bg': 'var(--card)',
                '--normal-bg-hover': 'var(--surface-subtle)',
                '--normal-border': 'var(--border)',
                '--normal-border-hover': 'var(--input)',
                '--normal-text': 'var(--card-foreground)',
                '--border-radius': '0.75rem',
                '--success-bg': 'var(--card)',
                '--success-border': 'var(--status-confirmed-border)',
                '--success-text': 'var(--foreground)',
                '--warning-bg': 'var(--card)',
                '--warning-border': 'var(--status-pending-border)',
                '--warning-text': 'var(--foreground)',
                '--error-bg': 'var(--card)',
                '--error-border': 'var(--status-danger-border)',
                '--error-text': 'var(--foreground)',
                '--info-bg': 'var(--card)',
                '--info-border': 'var(--border)',
                '--info-text': 'var(--foreground)',
              } as React.CSSProperties,
              classNames: {
                toast: 'font-sans! text-sm! shadow-lg!',
                title: 'font-medium! text-foreground!',
                description: 'text-xs! text-muted-foreground!',
                closeButton:
                  'border-border! bg-card! text-muted-foreground! hover:bg-surface-subtle! hover:text-foreground!',
                actionButton: 'bg-primary! text-primary-foreground! font-medium!',
                cancelButton: 'bg-secondary! text-secondary-foreground! font-medium!',
              },
            }}
          />
        </TooltipProvider>
      </LazyMotion>
    </MotionConfig>
  );
}
