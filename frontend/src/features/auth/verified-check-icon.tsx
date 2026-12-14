'use client';

import * as React from 'react';
import { useReducedMotion } from 'motion/react';
import { CircleCheckIcon } from '@/components/icons/circle-check-icon';
import type { AnimatedIconHandle } from '@/components/icons/types';

export interface VerifiedCheckIconProps extends React.AriaAttributes {
  className?: string;
  size?: number;
}

/**
 * Decorative, one-shot animated check for the verified-email confirmation.
 * Uses a parent-agnostic ref so the icon animates once on mount (respecting
 * reduced-motion) without needing a hover/focus trigger.
 */
export function VerifiedCheckIcon({
  className,
  size,
  'aria-hidden': ariaHidden = true,
}: VerifiedCheckIconProps) {
  const ref = React.useRef<AnimatedIconHandle>(null);
  const shouldReduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (shouldReduceMotion) return;
    ref.current?.startAnimation();
  }, [shouldReduceMotion]);

  return (
    <CircleCheckIcon
      ref={ref}
      size={size}
      className={className}
      aria-hidden={ariaHidden}
    />
  );
}
