'use client';

import * as React from 'react';
import { Calendar as CalendarBlankIcon } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { CalendarChevron, calendarClassNames } from './calendar-classnames';
import { PickerField } from './picker-field';
import { PickerSurface } from './picker-surface';

/** A date of birth can be a century old; the year menu reaches that far back. */
const DOB_YEARS = 110;

export interface DatePickerProps {
  label: string;
  /** ISO calendar date (`YYYY-MM-DD`). */
  value?: string;
  onChange: (value?: string) => void;
  /** Earliest selectable day. */
  minDate?: string;
  /** Latest selectable day. */
  maxDate?: string;
  placeholder?: string;
  /** `dropdown` gives month + year menus — the date-of-birth layout. */
  captionLayout?: 'label' | 'dropdown';
  /** `bar` = segment of the combined search bar; `field` = standalone control. */
  appearance?: 'bar' | 'field';
  invalid?: boolean;
  disabled?: boolean;
  /** Id for the hidden input, so a `<label htmlFor>` in a plain form matches. */
  id?: string;
  /** Renders a hidden `name=…` input carrying the ISO value for plain forms. */
  name?: string;
  className?: string;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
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

/** `Fri 12 Dec`, with the year only when it is not the current one (en-GB). */
function formatDay(date: Date, today: Date): string {
  const label = `${WEEKDAY_SHORT[date.getDay()]} ${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`;
  return date.getFullYear() === today.getFullYear() ? label : `${label} ${date.getFullYear()}`;
}

/**
 * `DESIGN.md` "Single date / DOB": one month, month and year menus for a date
 * of birth, the picked day written straight back and the surface closed. A
 * hidden `name=` input keeps it usable inside a plain `<form>`.
 */
export function DatePicker({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = 'Select date',
  captionLayout = 'label',
  appearance = 'field',
  invalid = false,
  disabled = false,
  id,
  name,
  className,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const dropdown = captionLayout === 'dropdown';
  const today = React.useMemo(() => startOfToday(), []);

  // A dropdown layout needs a bounded year list; otherwise follow the window given.
  const latest = React.useMemo(
    () => parseIsoDate(maxDate) ?? (dropdown ? startOfToday() : undefined),
    [maxDate, dropdown],
  );
  const earliest = React.useMemo(() => {
    if (minDate) return parseIsoDate(minDate);
    if (!dropdown || !latest) return undefined;
    return new Date(latest.getFullYear() - DOB_YEARS, 0, 1);
  }, [minDate, dropdown, latest]);

  const disabledDays = React.useMemo(() => {
    const matchers: Array<{ before: Date } | { after: Date }> = [];
    if (earliest) matchers.push({ before: earliest });
    if (latest) matchers.push({ after: latest });
    return matchers;
  }, [earliest, latest]);

  const selected = parseIsoDate(value);
  const defaultMonth = selected ?? startOfMonth(latest ?? earliest ?? startOfToday());

  return (
    <>
      <PickerSurface
        open={open}
        onOpenChange={setOpen}
        trigger={
          <PickerField
            label={label}
            value={selected ? formatDay(selected, today) : undefined}
            placeholder={placeholder}
            icon={<CalendarBlankIcon />}
            appearance={appearance}
            invalid={invalid}
            disabled={disabled}
            className={className}
          />
        }
        title={label}
        initialFocusSelector="[data-selected='true'] button:not([disabled]), [data-today='true'] button:not([disabled])"
        className="w-[min(21rem,calc(100vw-2rem))]"
        footer={
          value ? (
            <Button type="button" variant="ghost" onClick={() => onChange(undefined)}>
              Clear
            </Button>
          ) : undefined
        }
      >
        <DayPicker
          mode="single"
          weekStartsOn={1}
          numberOfMonths={1}
          captionLayout={captionLayout}
          reverseYears={dropdown}
          defaultMonth={defaultMonth}
          startMonth={earliest ? startOfMonth(earliest) : undefined}
          endMonth={latest ? startOfMonth(latest) : undefined}
          disabled={disabledDays.length > 0 ? disabledDays : undefined}
          selected={selected}
          onSelect={(date: Date | undefined) => {
            onChange(date ? toIsoDate(date) : undefined);
            setOpen(false);
          }}
          classNames={calendarClassNames({ single: true })}
          components={{ Chevron: CalendarChevron }}
          className="w-full"
        />
      </PickerSurface>
      {name ? <input type="hidden" id={id} name={name} value={value ?? ''} readOnly /> : null}
    </>
  );
}
