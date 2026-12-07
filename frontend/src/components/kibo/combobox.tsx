'use client';

import * as React from 'react';
import { Command } from 'cmdk';
import { CheckIcon, ChevronsUpDownIcon, SearchIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export interface ComboboxOption {
  value: string;
  label: string;
  meta?: string;
  keywords?: string[];
}

export interface KiboComboboxProps {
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
export function KiboCombobox({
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
  const selected = options.find((opt) => opt.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel ?? placeholder}
          disabled={disabled}
          className={cn('w-full justify-between font-normal', !selected && 'text-muted-foreground', className)}
        >
          <span className="truncate">
            {selected ? (
              <span className="flex items-center gap-2 truncate">
                <span className="truncate font-medium text-foreground">{selected.label}</span>
                {selected.meta && (
                  <span className="font-mono text-xs text-muted-foreground">{selected.meta}</span>
                )}
              </span>
            ) : (
              placeholder
            )}
          </span>
          <ChevronsUpDownIcon className="size-4 text-muted-foreground opacity-70" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] p-0" align="start">
        <Command className="flex w-full flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              placeholder={searchPlaceholder}
              className="flex h-8 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-60 overflow-y-auto p-1">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
              {emptyLabel}
            </Command.Empty>
            <Command.Group>
              {allowClear && selected && (
                <Command.Item
                  value="__clear_selection__"
                  onSelect={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="relative flex cursor-pointer select-none items-center rounded-md px-2.5 py-2 text-xs font-medium text-muted-foreground outline-none data-[selected=true]:bg-surface-subtle data-[selected=true]:text-foreground"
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
                    className="relative flex cursor-pointer select-none items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[selected=true]:bg-surface-subtle data-[selected=true]:text-foreground"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CheckIcon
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
}
