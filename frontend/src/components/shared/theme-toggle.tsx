'use client';

import * as React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MonitorIcon, MoonIcon, SunIcon } from '@phosphor-icons/react';
import { useTheme, type ThemeMode } from '@/lib/theme/theme-context';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const MODE_OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof SunIcon }> = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: MonitorIcon },
];

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { mode, resolvedTheme, setMode } = useTheme();
  const shouldReduceMotion = useReducedMotion();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const activeIconKey = mounted ? resolvedTheme : 'light';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Color theme (${mounted ? mode : 'system'})`}
          className="relative size-9 rounded-md sm:size-10 before:absolute before:-inset-1 before:content-['']"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={activeIconKey}
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -24, scale: 0.92 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 24, scale: 0.92 }}
              transition={{ duration: shouldReduceMotion ? 0.14 : 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="inline-flex items-center justify-center"
            >
              {activeIconKey === 'dark' ? (
                <MoonIcon aria-hidden="true" weight="duotone" className="size-4.5" />
              ) : (
                <SunIcon aria-hidden="true" weight="duotone" className="size-4.5" />
              )}
            </motion.span>
          </AnimatePresence>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={mounted ? mode : 'system'}
          onValueChange={(value) => setMode(value as ThemeMode)}
        >
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = mounted && mode === opt.value;
            return (
              <DropdownMenuRadioItem key={opt.value} value={opt.value}>
                <span className="flex items-center gap-2">
                  <Icon
                    aria-hidden="true"
                    weight={selected ? 'duotone' : 'regular'}
                    className="size-4"
                  />
                  <span>{opt.label}</span>
                </span>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
