'use client';

import * as React from 'react';
import { m, useReducedMotion, useScroll, useSpring } from 'motion/react';

/**
 * Thin fixed bar at the top of a long story showing how far the reader has
 * scrolled. Transform-only and aria-hidden: the article itself is the
 * accessible representation. Reduced motion maps scroll 1:1 with no spring.
 */
export function ReadingProgress() {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothed = useSpring(scrollYProgress, {
    stiffness: 320,
    damping: 40,
    restDelta: 0.001,
  });

  return (
    <m.div
      aria-hidden="true"
      style={{ scaleX: shouldReduceMotion ? scrollYProgress : smoothed }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-accent"
    />
  );
}
