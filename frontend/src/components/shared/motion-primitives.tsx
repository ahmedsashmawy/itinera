'use client';

import * as React from 'react';
import Link, { useLinkStatus, type LinkProps } from 'next/link';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import {
  AnimatePresence,
  m,
  stagger,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { currencyExponent, PLATFORM_CURRENCY } from '@/lib/format/money';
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
  currency = PLATFORM_CURRENCY,
  locale = 'en-US',
  className,
}: AnimatedMoneyProps) {
  const code = currency.trim().toUpperCase() || PLATFORM_CURRENCY;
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

export interface AnimatedNumberProps {
  value: number;
  className?: string;
  format?: Intl.NumberFormatOptions;
}

/**
 * Rolling count/total display with the same motion timings as `AnimatedMoney`.
 */
export function AnimatedNumber({
  value,
  className,
  format,
}: AnimatedNumberProps) {
  const shouldReduceMotion = useReducedMotion();
  // `number-flow` excludes scientific/engineering notation; keep the public prop broad.
  const formatProps = format
    ? {
        ...format,
        notation:
          format.notation === 'scientific' || format.notation === 'engineering'
            ? undefined
            : format.notation,
      }
    : undefined;

  return (
    <NumberFlow
      value={value}
      respectMotionPreference
      transformTiming={shouldReduceMotion ? { duration: 0 } : NUMBER_FLOW_TRANSFORM_TIMING}
      spinTiming={shouldReduceMotion ? { duration: 0 } : NUMBER_FLOW_TRANSFORM_TIMING}
      opacityTiming={shouldReduceMotion ? { duration: 0 } : NUMBER_FLOW_OPACITY_TIMING}
      format={formatProps}
      className={cn('tabular-nums', className)}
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
        'itinera-link-pending inline-block size-1.5 shrink-0 rounded-full bg-accent',
        className,
      )}
    />
  );
}

export type ViewTransitionLinkProps = LinkProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps>;

/**
 * Thin `<Link>` wrapper forwarding React 19.3 / Next 16.5 `transitionTypes`.
 * Forwards its ref so Radix `asChild` triggers (NavigationMenu.Link) keep working.
 */
export const ViewTransitionLink = React.forwardRef<HTMLAnchorElement, ViewTransitionLinkProps>(
  function ViewTransitionLink(
    { transitionTypes = ['itinera-nav'], children, className, ...props },
    ref,
  ) {
    return (
      <Link ref={ref} transitionTypes={transitionTypes} className={className} {...props}>
        {children}
      </Link>
    );
  },
);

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

/**
 * Shared-layout (`layoutId`) active background pill for tabs, filter chips, and nav links.
 */
export function SlidingPill({
  layoutId,
  className,
}: {
  layoutId: string;
  className?: string;
}) {
  return (
    <m.span
      layoutId={layoutId}
      aria-hidden="true"
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={cn(
        'pointer-events-none absolute inset-0 -z-10 rounded-md bg-card shadow-2xs',
        className,
      )}
    />
  );
}

/**
 * Reflowing list wrapper (`layout` + `AnimatePresence`) for filtered/sorted results
 * (flights, hotels, itinerary stops). Do not wrap `@dnd-kit` `useSortable` rows.
 */
export function AnimatedList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <m.div layout className={className}>
      <AnimatePresence mode="popLayout" initial={false}>
        {children}
      </AnimatePresence>
    </m.div>
  );
}

export function AnimatedListItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <m.div
      layout
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      className={className}
    >
      {children}
    </m.div>
  );
}

/**
 * Subtle vertical scroll parallax (`useScroll` + `useTransform`) for editorial hero/gallery frames.
 */
export function ScrollDepthFrame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-10, 10]);

  return (
    <div ref={ref} className={cn('relative overflow-hidden rounded-xl', className)}>
      <m.div style={shouldReduceMotion ? undefined : { y }}>
        {children}
      </m.div>
    </div>
  );
}

/**
 * Sticky booking rail wrapper that subtly elevates its dock shadow and scale as the page scrolls.
 */
export function StickyBookingShell({
  children,
  ariaLabel = 'Book a stay',
  className,
}: {
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}) {
  const ref = React.useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const shadowOpacity = useTransform(scrollY, [160, 420], [0, 1]);
  const scale = useTransform(scrollY, [160, 420], [1, 0.995]);

  return (
    <m.aside
      ref={ref}
      aria-label={ariaLabel}
      style={shouldReduceMotion ? undefined : { scale }}
      className={cn(
        'relative flex min-w-0 flex-col gap-4 rounded-2xl lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start',
        className,
      )}
    >
      <m.span
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { opacity: shadowOpacity }}
        className="pointer-events-none absolute inset-0 -z-10 rounded-2xl shadow-[var(--shadow-dock)]"
      />
      {children}
    </m.aside>
  );
}
