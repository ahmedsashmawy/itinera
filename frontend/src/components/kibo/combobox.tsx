'use client';

import * as React from 'react';
import { Command } from 'cmdk';
import { CaretUpDownIcon, CheckIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export interface ComboboxOption {
  value: string;
  label: string;
  triggerCode?: string;
  triggerLabel?: string;
  meta?: string;
  keywords?: string[];
}

export interface KiboComboboxProps {
  id?: string;
  options: ComboboxOption[];
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * FLT-02 / GEN-12: Accessible searchable selector for airports (with IATA + IANA zone),
 * countries, and cities.
 */
export const KiboCombobox = React.memo(function KiboCombobox({
  id,
  options,
  value,
  onChange,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search...',
  emptyLabel = 'No matching entries.',
  disabled = false,
  allowClear = false,
  className,
  ariaLabel,
}: KiboComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const listId = React.useId();
  const selected = options.find((opt) => opt.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={ariaLabel ?? placeholder}
          disabled={disabled}
          className={cn('w-full justify-between border-input font-normal', !selected && 'text-muted-foreground', className)}
        >
          <span className="min-w-0 truncate">
            {selected ? (
              selected.triggerCode ? (
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="shrink-0 font-mono text-xs font-semibold text-primary">
                    {selected.triggerCode}
                  </span>
                  <span aria-hidden="true" className="shrink-0 text-muted-foreground">
                    ·
                  </span>
                  <span className="truncate font-medium text-foreground">
                    {selected.triggerLabel ?? selected.label}
                  </span>
                </span>
              ) : (
                <span className="flex items-center gap-2 truncate">
                  <span className="truncate font-medium text-foreground">{selected.label}</span>
                  {selected.meta && (
                    <span className="font-mono text-xs text-muted-foreground">{selected.meta}</span>
                  )}
                </span>
              )
            ) : (
              placeholder
            )}
          </span>
          <CaretUpDownIcon aria-hidden="true" className="size-4 text-muted-foreground opacity-70" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(max(var(--radix-popover-trigger-width),20rem),calc(100vw-2rem))] max-w-[calc(100vw-2rem)] p-0"
        align="start"
      >
        <Command loop className="flex w-full flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground">
          <div className="flex items-center gap-2 rounded-t-xl border-b border-border px-3 py-2 focus-within:bg-surface-subtle/40">
            <MagnifyingGlassIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              className="flex h-8 w-full rounded-md bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 md:text-sm"
            />
          </div>
          <Command.List id={listId} className="max-h-60 overflow-y-auto p-1">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
              {emptyLabel}
            </Command.Empty>
            <Command.Group>
              {allowClear && selected && (
                <Command.Item
                  value="__clear_selection__"
                  keywords={['clear', 'reset']}
                  onSelect={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="relative flex cursor-pointer select-none items-center rounded-md px-2.5 py-2 text-xs font-medium text-muted-foreground outline-none data-[selected=true]:bg-secondary data-[selected=true]:text-secondary-foreground data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-border"
                >
                  Clear selection
                </Command.Item>
              )}
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <Command.Item
                    key={opt.value}
                    value={`${opt.label} ${opt.value} ${opt.meta ?? ''}`}
                    keywords={opt.keywords}
                    onSelect={() => {
                      onChange(allowClear && isSelected ? '' : opt.value);
                      setOpen(false);
                    }}
                    className="relative flex cursor-pointer select-none items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[selected=true]:bg-secondary data-[selected=true]:text-secondary-foreground data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-border"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CheckIcon
                        aria-hidden="true"
                        weight="bold"
                        className={cn('size-4 shrink-0 text-primary', isSelected ? 'opacity-100' : 'opacity-0')}
                      />
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {opt.meta && (
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">{opt.meta}</span>
                    )}
                  </Command.Item>
                );
              })}
            </Command.Group>
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
});
