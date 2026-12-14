'use client';

import * as React from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { cn } from '@/lib/utils';
import { SHEET_QUERY, SHORT_VIEWPORT_QUERY, useMediaQuery } from './use-media-query';

export interface PickerSurfaceProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The field that opens the surface (usually a `PickerField`). */
  trigger: React.ReactElement;
  /** Shown as the sheet title on phones and as the popover's accessible name. */
  title: string;
  description?: string;
  /** Sticky action row (Reset / Done). Rendered under the content on both surfaces. */
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** Popover width on desktop; content decides height. */
  className?: string;
  align?: 'start' | 'center' | 'end';
  /** Element to focus when the surface opens (search input, first day, …). */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** Fallback focus target inside the surface, queried when no ref is available. */
  initialFocusSelector?: string;
  /** Searchable lists: keep the phone sheet at a fixed tall height so it does not jump while filtering. */
  tall?: boolean;
}

/**
 * One opening behaviour for every picker: an anchored popover from 640 px up,
 * a bottom sheet with a title and sticky actions on phones. Escape and outside
 * clicks close both; focus returns to the trigger.
 */
export function PickerSurface({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  footer,
  children,
  className,
  align = 'start',
  initialFocusRef,
  initialFocusSelector,
  tall = false,
}: PickerSurfaceProps) {
  const phone = useMediaQuery(SHEET_QUERY);
  const shortViewport = useMediaQuery(SHORT_VIEWPORT_QUERY);
  const sheet = phone || shortViewport;
  const contentRef = React.useRef<HTMLDivElement>(null);
  const focusInitial = (event: Event) => {
    const target =
      initialFocusRef?.current ??
      (initialFocusSelector
        ? contentRef.current?.querySelector<HTMLElement>(initialFocusSelector)
        : null);
    if (!target) return;
    event.preventDefault();
    target.focus();
  };

  if (sheet) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false} repositionInputs={false}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent
          ref={contentRef}
          onOpenAutoFocus={focusInitial}
          className={cn('mx-auto max-h-[92dvh] sm:max-w-xl', tall && 'h-[85dvh]')}
        >
          <DrawerHeader className="text-left">
            <DrawerTitle>{title}</DrawerTitle>
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">{children}</div>
          {footer ? (
            <DrawerFooter className="flex-row items-center justify-between gap-3 border-t border-border bg-card">
              {footer}
            </DrawerFooter>
          ) : null}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        align={align}
        sideOffset={8}
        collisionPadding={16}
        aria-label={title}
        onOpenAutoFocus={focusInitial}
        className={cn('w-[min(26rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-[var(--shadow-pop)]', className)}
      >
        <div className="max-h-[min(34rem,calc(var(--radix-popover-content-available-height)-1rem))] overflow-y-auto overscroll-contain p-4">
          {children}
        </div>
        {footer ? (
          <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">{footer}</div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
