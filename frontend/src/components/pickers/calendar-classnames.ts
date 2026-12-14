'use client';

import * as React from 'react';
import { ChevronLeft as CaretLeftIcon, ChevronRight as CaretRightIcon } from 'lucide-react';
import type { ChevronProps, ClassNames } from 'react-day-picker';
import { cn } from '@/lib/utils';

/**
 * The fill for one committed end of a range, and for the whole selection in
 * single mode. `[&>button:hover]` out-specifies the day button's own hover so
 * the fill survives the pointer.
 */
export const SELECTED_DAY_CLASSES =
  'rounded-lg bg-primary text-primary-foreground [&>button:hover]:bg-primary [&>button:hover]:text-primary-foreground';

/**
 * Marks the caption that `react-day-picker` renders *next to* a month/year
 * dropdown (it is `aria-hidden`, the real `<select>` already shows the value),
 * so `dropdown_root` can hide it in dropdown layouts only.
 */
const CAPTION_MARKER = 'itinera-calendar-caption';

export interface CalendarClassNamesOptions {
  /**
   * Single mode styles `selected` with the primary fill. Range mode leaves
   * `selected` plain: every day inside a range carries it, so the fill goes on
   * `range_start` / `range_end` (and on the picker's own "pending from" day).
   */
  single?: boolean;
}

/**
 * One visual language for both date pickers, applied over `react-day-picker`
 * v9's UI slots (see `src/components/kibo/calendar.tsx` for the reference).
 * Tokens only, per `DESIGN.md`: the middle of a range is a `surface-subtle`
 * band, its ends are `primary`, and today is marked with a dot, never a frame.
 */
export function calendarClassNames({ single = false }: CalendarClassNamesOptions = {}): Partial<ClassNames> {
  return {
    months: 'relative flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:justify-center sm:gap-8',
    month: 'flex flex-col gap-3',
    month_caption: 'flex h-9 items-center justify-center px-10',
    caption_label: `${CAPTION_MARKER} text-sm font-semibold text-foreground`,
    nav: 'pointer-events-none absolute inset-x-0 top-0 z-10 flex h-9 items-center justify-between',
    button_previous: cn(
      'pointer-events-auto inline-flex size-9 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-150 [transition-timing-function:var(--ease-out)]',
      'hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      'aria-disabled:pointer-events-none aria-disabled:opacity-40',
    ),
    button_next: cn(
      'pointer-events-auto inline-flex size-9 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-150 [transition-timing-function:var(--ease-out)]',
      'hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      'aria-disabled:pointer-events-none aria-disabled:opacity-40',
    ),
    // Month/year menus (a date of birth) dressed as our select.
    dropdowns: 'flex items-center justify-center gap-2',
    dropdown_root: `relative inline-flex items-center [&_.${CAPTION_MARKER}]:hidden`,
    dropdown: cn(
      'h-9 rounded-md border border-input bg-card px-2 text-sm font-medium text-foreground outline-none',
      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    ),
    months_dropdown: 'min-w-28',
    years_dropdown: 'min-w-24',
    month_grid: 'w-full border-collapse',
    weekdays: 'flex',
    weekday: 'w-11 text-center text-xs font-medium text-muted-foreground sm:w-10',
    week: 'mt-1 flex w-full',
    // 44 px cells on phones, 40 px from 640 px up (DESIGN.md touch rule).
    day: 'relative size-11 p-0 text-center text-sm focus-within:relative focus-within:z-20 sm:size-10',
    day_button: cn(
      'inline-flex size-11 items-center justify-center rounded-lg text-sm font-normal text-inherit tabular-nums transition-colors duration-150 [transition-timing-function:var(--ease-out)]',
      'hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      'disabled:pointer-events-none sm:size-10',
    ),
    selected: single ? SELECTED_DAY_CLASSES : '',
    range_start: SELECTED_DAY_CLASSES,
    range_end: SELECTED_DAY_CLASSES,
    range_middle: 'bg-surface-subtle text-foreground [&>button:hover]:bg-surface-subtle [&>button:hover]:text-foreground',
    today: "after:absolute after:bottom-0.5 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-accent after:content-['']",
    outside: 'text-muted-foreground',
    disabled: 'text-muted-foreground opacity-45',
    hidden: 'invisible',
  };
}

/**
 * Lucide chevrons for the month navigation (and the dropdown caret), never
 * the library's default SVG.
 */
export function CalendarChevron({ orientation = 'right', className }: ChevronProps) {
  const icon =
    orientation === 'left' ? CaretLeftIcon : orientation === 'up' ? CaretLeftIcon : CaretRightIcon;
  return React.createElement(icon, {
    'aria-hidden': true,
    className: cn('size-4', (orientation === 'down' || orientation === 'up') && 'rotate-90', className),
  });
}
