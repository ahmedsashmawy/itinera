'use client';

import * as React from 'react';
import { DatePicker } from '@/components/pickers/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * Radix reserves an empty string for "clear the selection", so the empty choice
 * travels through the Select as a sentinel and maps back to `''` on the way out.
 */
const ALL_VALUE = '__all__';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSelectProps {
  id?: string;
  /**
   * Submitted field name for a plain GET `<form>`: a hidden input carries the
   * real value (Radix's own `name` bubble would submit the sentinel instead).
   */
  name?: string;
  options: FilterOption[];
  /** Label of the empty choice; omit it when the field always has a value. */
  allLabel?: string;
  /** Initial value for an uncontrolled field. */
  defaultValue?: string;
  /** Controlled value; pair with `onValueChange`. */
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/**
 * The shadcn Select for admin filters, usable inside a plain GET form (a hidden
 * input submits the value) or as a controlled React field.
 */
export function FilterSelect({
  id,
  name,
  options,
  allLabel,
  defaultValue,
  value,
  onValueChange,
  disabled,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: FilterSelectProps) {
  const controlled = value !== undefined;
  const [internal, setInternal] = React.useState(defaultValue ?? '');
  const current = controlled ? value : internal;
  const selectValue = current === '' && allLabel !== undefined ? ALL_VALUE : current;

  const handleChange = (next: string) => {
    const real = next === ALL_VALUE ? '' : next;
    if (!controlled) setInternal(real);
    onValueChange?.(real);
  };

  return (
    <>
      <Select value={selectValue} onValueChange={handleChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          className={className}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {allLabel !== undefined ? <SelectItem value={ALL_VALUE}>{allLabel}</SelectItem> : null}
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {name ? <input type="hidden" name={name} value={current} /> : null}
    </>
  );
}

export interface FilterDateProps {
  id?: string;
  /** Submitted field name for a plain GET `<form>`. */
  name: string;
  label: string;
  defaultValue?: string;
  className?: string;
}

/** A DatePicker whose hidden `name=` input submits the ISO date in a plain form. */
export function FilterDate({ id, name, label, defaultValue = '', className }: FilterDateProps) {
  const [value, setValue] = React.useState(defaultValue);
  return (
    <DatePicker
      label={label}
      id={id}
      name={name}
      value={value || undefined}
      onChange={(next) => setValue(next ?? '')}
      className={className}
    />
  );
}
