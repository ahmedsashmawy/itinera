'use client';

import * as React from 'react';
import { useReducedMotion } from 'motion/react';
import type { AnimatedIconHandle } from './types';

/**
 * Parent-delegated trigger for AnimateIcons (Lucide) components.
 * Passing `ref` puts an AnimateIcons component into controlled mode, so
 * spreading `triggerProps` onto a parent Button, Link, Tab, or card ensures
 * hover and keyboard focus reliably animate the icon even when `[&_svg]:pointer-events-none`
 * is set on the parent.
 */
export function useIconTrigger() {
  const ref = React.useRef<AnimatedIconHandle>(null);
  const shouldReduceMotion = useReducedMotion();

  const start = React.useCallback(() => {
    if (shouldReduceMotion) return;
    ref.current?.startAnimation();
  }, [shouldReduceMotion]);

  const stop = React.useCallback(() => {
    ref.current?.stopAnimation();
  }, []);

  const triggerProps = React.useMemo(
    () => ({
      onMouseEnter: start,
      onMouseLeave: stop,
      onFocus: start,
      onBlur: stop,
    }),
    [start, stop],
  );

  return { ref, start, stop, triggerProps };
}
