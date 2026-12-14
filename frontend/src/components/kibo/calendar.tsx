'use client';

import * as React from 'react';
import { DayPicker, type DayPickerProps } from 'react-day-picker';
import { ChevronLeft as CaretLeftIcon, ChevronRight as CaretRightIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

export type KiboCalendarProps = DayPickerProps;

/**
 * Date/range selector styled over `react-day-picker` v9 UI slots.
 */
export function KiboCalendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: KiboCalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn('rounded-xl border border-border bg-card p-3', className)}
      classNames={{
        months: 'relative flex flex-col gap-4 sm:flex-row',
        month: 'flex flex-col gap-3',
        month_caption: 'flex h-8 items-center justify-center px-9',
        caption_label: 'text-sm font-semibold text-foreground',
        nav: 'pointer-events-none absolute inset-x-0 top-0 z-10 flex h-8 items-center justify-between',
        button_previous: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'pointer-events-auto size-8 p-0 text-muted-foreground hover:text-foreground',
        ),
        button_next: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'pointer-events-auto size-8 p-0 text-muted-foreground hover:text-foreground',
        ),
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'w-9 text-center text-xs font-medium text-muted-foreground',
        week: 'mt-1.5 flex w-full',
        day: 'relative size-9 p-0 text-center text-sm focus-within:relative focus-within:z-20',
        day_button: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-9 font-mono text-xs font-normal tabular-nums aria-selected:opacity-100',
        ),
        selected:
          'rounded-md bg-primary text-primary-foreground [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground',
        range_start:
          'rounded-l-md bg-primary text-primary-foreground [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground',
        range_end:
          'rounded-r-md bg-primary text-primary-foreground [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground',
        range_middle:
          'bg-surface-subtle text-foreground [&>button]:hover:bg-surface-subtle [&>button]:hover:text-foreground',
        today: 'rounded-md border border-accent text-accent-strong font-semibold',
        outside: 'text-muted-foreground',
        disabled: 'text-muted-foreground opacity-45 line-through',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, ...chevronProps }) =>
          orientation === 'left' ? (
            <CaretLeftIcon className="size-4" {...chevronProps} aria-hidden="true" />
          ) : (
            <CaretRightIcon className="size-4" {...chevronProps} aria-hidden="true" />
          ),
      }}
      {...props}
    />
  );
}
