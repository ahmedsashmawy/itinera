'use client';

import * as React from 'react';
import { BellIcon } from './bell-icon';
import { BookmarkIcon } from './bookmark-icon';
import { ClockIcon } from './clock-icon';
import { CompassIcon } from './compass-icon';
import { CopyIcon } from './copy-icon';
import { GlobeIcon } from './globe-icon';
import { HeartIcon } from './heart-icon';
import { SendIcon } from './send-icon';
import { ShareIcon } from './share-icon';
import { ShieldCheckIcon } from './shield-check-icon';
import { TrashIcon } from './trash-icon';
import type { AnimatedIconHandle, AnimatedIconProps } from './types';
import { useIconTrigger } from './use-icon-trigger';
import { cn } from '@/lib/utils';

export type SnapIconName =
  | 'bell'
  | 'bookmark'
  | 'clock'
  | 'compass'
  | 'copy'
  | 'globe'
  | 'heart'
  | 'send'
  | 'share'
  | 'shield-check'
  | 'trash';

type SnapIconComponent = React.ForwardRefExoticComponent<
  AnimatedIconProps & React.RefAttributes<AnimatedIconHandle>
>;

const SNAP_ICONS: Record<SnapIconName, SnapIconComponent> = {
  bell: BellIcon,
  bookmark: BookmarkIcon,
  clock: ClockIcon,
  compass: CompassIcon,
  copy: CopyIcon,
  globe: GlobeIcon,
  heart: HeartIcon,
  send: SendIcon,
  share: ShareIcon,
  'shield-check': ShieldCheckIcon,
  trash: TrashIcon,
};

export interface SnapIconHoverContainerProps {
  iconName: SnapIconName;
  iconSize?: number;
  strokeWidth?: number;
  iconClassName?: string;
  iconWrapperClassName?: string;
  className?: string;
  /** Render as `li` when the container is a direct child of a semantic list. */
  as?: 'div' | 'li';
  children: React.ReactNode;
}

/**
 * Client hover/focus container so Server Components can render parent-triggered
 * Snapicon highlights without passing component references across the RSC boundary.
 */
export function SnapIconHoverContainer({
  iconName,
  iconSize = 20,
  strokeWidth = 1.65,
  iconClassName = 'size-5',
  iconWrapperClassName = 'flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-primary',
  className,
  as: Tag = 'div',
  children,
}: SnapIconHoverContainerProps) {
  const { ref, triggerProps } = useIconTrigger();
  const Icon = SNAP_ICONS[iconName];

  return (
    <Tag className={className} {...triggerProps}>
      <div className={iconWrapperClassName}>
        <Icon
          ref={ref}
          trigger="manual"
          size={iconSize}
          strokeWidth={strokeWidth}
          aria-hidden="true"
          className={iconClassName}
        />
      </div>
      {children}
    </Tag>
  );
}

export interface SnapIconTermCardProps {
  iconName: SnapIconName;
  label: string;
  value: React.ReactNode;
  className?: string;
}

/**
 * Valid `<dl>` term/value card whose Snapicon animates when hovering anywhere on the card.
 */
export function SnapIconTermCard({
  iconName,
  label,
  value,
  className,
}: SnapIconTermCardProps) {
  const { ref, triggerProps } = useIconTrigger();
  const Icon = SNAP_ICONS[iconName];

  return (
    <div
      className={cn(
        'flex flex-col gap-1 rounded-lg border border-border bg-card p-4 transition-colors hover:border-border/80',
        className,
      )}
      {...triggerProps}
    >
      <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon
          ref={ref}
          trigger="manual"
          size={14}
          strokeWidth={1.7}
          aria-hidden="true"
          className="size-3.5 shrink-0"
        />
        {label}
      </dt>
      <dd className="font-mono text-lg font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}
