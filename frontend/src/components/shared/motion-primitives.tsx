'use client';

import * as React from 'react';
import Link, { useLinkStatus, type LinkProps } from 'next/link';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { m, stagger, useReducedMotion } from 'motion/react';
import { currencyExponent } from '@/lib/format/money';
import { cn } from '@/lib/utils';

const NUMBER_FLOW_TRANSFORM_TIMING = {
  duration: 360,
  easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
} as const;

const NUMBER_FLOW_OPACITY_TIMING = {
  duration: 220,
  easing: 'ease-out',
} as const;

export interface AnimatedMoneyProps {
  amountMinor: number;
  currency?: string;
  locale?: string;
  className?: string;
}

/**
 * Rolling minor-unit currency display honoring zero-decimal currencies such as JPY (`PAY-04`).
 */
export function AnimatedMoney({
  amountMinor,
  currency = 'USD',
  locale = 'en-US',
  className,
}: AnimatedMoneyProps) {
  const code = currency.trim().toUpperCase() || 'USD';
  const exponent = currencyExponent(code);
  const majorValue = amountMinor / 10 ** exponent;

  return (
    <NumberFlow
      value={majorValue}
      locales={locale}
      respectMotionPreference
      transformTiming={NUMBER_FLOW_TRANSFORM_TIMING}
      spinTiming={NUMBER_FLOW_TRANSFORM_TIMING}
      opacityTiming={NUMBER_FLOW_OPACITY_TIMING}
      format={{
        style: 'currency',
        currency: code,
        minimumFractionDigits: exponent,
        maximumFractionDigits: exponent,
      }}
      className={cn('font-mono tabular-nums', className)}
    />
  );
}

/**
 * Rolling `MM:SS` inventory hold countdown timer (`FLT-22`).
 */
export function AnimatedCountdown({
  secondsRemaining,
  className,
}: {
  secondsRemaining: number;
  className?: string;
}) {
  const safe = Math.max(0, Math.floor(secondsRemaining));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return (
    <NumberFlowGroup>
      <span className={cn('inline-flex items-baseline font-mono tabular-nums', className)}>
        <NumberFlow
          value={minutes}
          trend={-1}
          respectMotionPreference
          transformTiming={NUMBER_FLOW_TRANSFORM_TIMING}
          spinTiming={NUMBER_FLOW_TRANSFORM_TIMING}
          opacityTiming={NUMBER_FLOW_OPACITY_TIMING}
          format={{ minimumIntegerDigits: 2, useGrouping: false }}
        />
        <span>:</span>
        <NumberFlow
          value={seconds}
          trend={-1}
          respectMotionPreference
          transformTiming={NUMBER_FLOW_TRANSFORM_TIMING}
          spinTiming={NUMBER_FLOW_TRANSFORM_TIMING}
          opacityTiming={NUMBER_FLOW_OPACITY_TIMING}
          format={{ minimumIntegerDigits: 2, useGrouping: false }}
        />
      </span>
    </NumberFlowGroup>
  );
}

/**
 * Native Next.js 16.5 navigation pending indicator rendered inside `<Link>`.
 */
export function RoutePendingIndicator({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'meridian-link-pending inline-block size-1.5 shrink-0 rounded-full bg-accent',
        className,
      )}
    />
  );
}

export type ViewTransitionLinkProps = LinkProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps>;

/**
 * Thin `<Link>` wrapper forwarding React 19.3 / Next 16.5 `transitionTypes`.
 */
export function ViewTransitionLink({
  transitionTypes = ['meridian-nav'],
  children,
  className,
  ...props
}: ViewTransitionLinkProps) {
  return (
    <Link transitionTypes={transitionTypes} className={className} {...props}>
      {children}
    </Link>
  );
}

const listVariants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: stagger(0.04, { ease: 'easeOut' }),
    },
  },
};

const reducedListVariants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, transform: 'translateY(6px)' },
  visible: {
    opacity: 1,
    transform: 'translateY(0px)',
    transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] as const },
  },
};

const reducedItemVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.16, ease: 'easeOut' as const },
  },
};

export function StaggerList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <m.div
      variants={shouldReduceMotion ? reducedListVariants : listVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      className={className}
    >
      {children}
    </m.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <m.div variants={shouldReduceMotion ? reducedItemVariants : itemVariants} className={className}>
      {children}
    </m.div>
  );
}
