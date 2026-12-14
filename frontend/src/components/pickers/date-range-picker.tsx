'use client';

import * as React from 'react';
import { Calendar as CalendarBlankIcon } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CalendarChevron, SELECTED_DAY_CLASSES, calendarClassNames } from './calendar-classnames';
import { PickerField } from './picker-field';
import { PickerSurface } from './picker-surface';
import { SHEET_QUERY, useMediaQuery } from './use-media-query';

/** ISO calendar dates (`YYYY-MM-DD`), never UTC instants (`GEN-06`). */
export interface DateRangeValue {
  from?: string;
  to?: string;
}

export interface DateRangePickerProps {
  /** Field label and surface title. */
  label?: string;
  /** Left summary box label (flights say depart). */
  startLabel?: string;
  /** Right summary box label (hotels say return, stays say check-out). */
  endLabel?: string;
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  /** `single` is the one-way case: only `from` is kept. */
  mode?: 'range' | 'single';
  /** Permit days before today and drop the booking horizon when no bounds are given. */
  allowPastDates?: boolean;
  /** Earliest selectable day. Defaults to today unless `allowPastDates` is set. */
  minDate?: string;
  /** Latest selectable day. Defaults to today + 355 days unless `allowPastDates` is set. */
  maxDate?: string;
  /** Text on the closed field while empty. Defaults to "Add dates". */
  placeholder?: string;
  /** Visible hint while a range is incomplete. Defaults to "Pick a return date". */
  emptyHint?: string;
  /** `bar` = segment of the combined search bar; `field` = standalone control. */
  appearance?: 'bar' | 'field';
  /** Controlled open state; omit to let the picker manage its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Hotels count nights, trips count days (a day count includes the last day). */
  nightsLabel?: 'nights' | 'days';
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  className?: string;
}

/** A year of bookable calendar, like the flag carriers. */
const HORIZON_DAYS = 355;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Parse as a local calendar date — `new Date(iso)` would shift the day. */
function parseIsoDate(iso?: string): Date | undefined {
  const match = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Local calendar days between two dates, DST-safe. */
function calendarDaysBetween(from: Date, to: Date): number {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / 86_400_000);
}

/** `Fri 12 Dec`, with the year only when it is not the current one (en-GB). */
function formatDay(date: Date, today: Date): string {
  const label = `${WEEKDAY_SHORT[date.getDay()]} ${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`;
  return date.getFullYear() === today.getFullYear() ? label : `${label} ${date.getFullYear()}`;
}

/** Hotels report nights; a trip's day count includes the day it ends. */
function formatSpan(nights: number, label: 'nights' | 'days'): string {
  const count = label === 'days' ? nights + 1 : nights;
  const noun = label === 'days' ? 'day' : 'night';
  return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

/** One half of the live summary above the calendar. */
function SummaryBox({
  label,
  date,
  today,
  active,
}: {
  label: string;
  date?: Date;
  today: Date;
  active: boolean;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 flex-col gap-0.5 rounded-lg border px-3 py-2',
        active ? 'border-primary' : 'border-border',
      )}
    >
      <span className="text-xs font-medium leading-4 text-muted-foreground">{label}</span>
      <span
        className={cn(
          'truncate text-sm font-semibold leading-5',
          date ? 'text-foreground' : 'font-normal text-muted-foreground',
        )}
      >
        {date ? formatDay(date, today) : 'Add date'}
      </span>
    </div>
  );
}

/**
 * `DESIGN.md` "Date range": two months side by side on desktop, one month plus
 * the navigation buttons on phones (a stacked 13-month list was rejected: it is
 * far too heavy a render), a live depart/return summary, nights below the
 * field, and an explicit Reset / Done pair — a complete range never auto-closes
 * under the reader's finger.
 */
export function DateRangePicker({
  label = 'Dates',
  startLabel = 'Depart',
  endLabel = 'Return',
  value,
  onChange,
  mode = 'range',
  allowPastDates = false,
  minDate,
  maxDate,
  placeholder = 'Add dates',
  emptyHint = 'Pick a return date',
  appearance = 'field',
  open,
  onOpenChange,
  nightsLabel = 'nights',
  invalid = false,
  describedBy,
  disabled = false,
  className,
}: DateRangePickerProps) {
  const sheet = useMediaQuery(SHEET_QUERY);
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const controlled = open !== undefined;
  const surfaceOpen = controlled ? open : uncontrolledOpen;

  const handleOpenChange = (next: boolean) => {
    if (!controlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const today = React.useMemo(() => startOfToday(), []);
  // Explicit bounds always win; only the default bounds depend on allowPastDates.
  const earliest = React.useMemo(
    () => parseIsoDate(minDate) ?? (allowPastDates ? undefined : startOfToday()),
    [minDate, allowPastDates],
  );
  const latest = React.useMemo(
    () => parseIsoDate(maxDate) ?? (allowPastDates ? undefined : addDays(startOfToday(), HORIZON_DAYS)),
    [maxDate, allowPastDates],
  );

  const from = parseIsoDate(value.from);
  const to = parseIsoDate(value.to);
  const complete = mode === 'single' ? Boolean(from) : Boolean(from && to);
  // react-day-picker restarts a complete range, so the next click is always `from`.
  const nextField: 'from' | 'to' = from && !to && mode === 'range' ? 'to' : 'from';
  const nights = from && to ? calendarDaysBetween(from, to) : 0;
  const months = sheet ? 1 : 2;

  const valueText = !from
    ? undefined
    : mode === 'single' || !to
      ? formatDay(from, today)
      : `${formatDay(from, today)} – ${formatDay(to, today)}`;
  const hint = mode === 'single' ? 'One way' : from && to ? formatSpan(nights, nightsLabel) : undefined;

  const selectRange = (range: { from?: Date; to?: Date } | undefined) => {
    onChange({
      from: range?.from ? toIsoDate(range.from) : undefined,
      to: range?.to ? toIsoDate(range.to) : undefined,
    });
  };

  const disabledDays = [
    ...(earliest ? [{ before: earliest }] : []),
    ...(latest ? [{ after: latest }] : []),
  ];

  const calendarProps = {
    weekStartsOn: 1 as const,
    numberOfMonths: months,
    pagedNavigation: months > 1,
    defaultMonth: from ?? startOfMonth(earliest ?? today),
    startMonth: earliest ? startOfMonth(earliest) : undefined,
    endMonth: latest ? startOfMonth(latest) : undefined,
    disabled: disabledDays,
    classNames: calendarClassNames({ single: mode === 'single' }),
    components: { Chevron: CalendarChevron },
    className: 'w-full',
  };

  return (
    <PickerSurface
      open={surfaceOpen}
      onOpenChange={handleOpenChange}
      trigger={
        <PickerField
          label={label}
          value={valueText}
          placeholder={placeholder}
          hint={hint}
          icon={<CalendarBlankIcon />}
          appearance={appearance}
          invalid={invalid}
          describedBy={describedBy}
          disabled={disabled}
          className={className}
        />
      }
      title={label}
      initialFocusSelector="[data-selected='true'] button:not([disabled]), [data-today='true'] button:not([disabled])"
      className="w-[min(44rem,calc(100vw-2rem))]"
      footer={
        <>
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" onClick={() => onChange({})} disabled={!from && !to}>
              Reset
            </Button>
            {mode === 'range' && !complete ? (
              <span className="text-xs text-muted-foreground">{emptyHint}</span>
            ) : null}
          </div>
          <Button
            type="button"
            variant="default"
            onClick={() => handleOpenChange(false)}
            disabled={mode === 'range' && !complete}
            title={mode === 'range' && !complete ? 'Pick a departure and a return date' : undefined}
          >
            Done
          </Button>
        </>
      }
    >
      <div className="flex flex-col">
        <div className="mb-3 flex gap-2">
          <SummaryBox label={startLabel} date={from} today={today} active={nextField === 'from'} />
          {mode === 'range' ? (
            <SummaryBox label={endLabel} date={to} today={today} active={nextField === 'to'} />
          ) : null}
        </div>

        {mode === 'range' ? (
          <DayPicker
            mode="range"
            resetOnSelect
            {...calendarProps}
            selected={{ from, to }}
            onSelect={selectRange}
            modifiers={{ pendingFrom: from && !to ? from : undefined }}
            modifiersClassNames={{ pendingFrom: SELECTED_DAY_CLASSES }}
          />
        ) : (
          <DayPicker
            mode="single"
            {...calendarProps}
            selected={from}
            onSelect={(date: Date | undefined) => {
              onChange({ from: date ? toIsoDate(date) : undefined });
              handleOpenChange(false);
            }}
          />
        )}
      </div>
    </PickerSurface>
  );
}
