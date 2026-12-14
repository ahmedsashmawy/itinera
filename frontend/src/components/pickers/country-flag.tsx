'use client';

import * as React from 'react';
import * as Flags from 'country-flag-icons/react/3x2';
import { cn } from '@/lib/utils';

/** The `country-flag-icons/react/3x2` barrel types every flag as this shape. */
type FlagComponent = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const FLAG_BY_CODE = Flags as unknown as Record<string, FlagComponent | undefined>;

export interface CountryFlagProps {
  /** ISO 3166-1 alpha-2 country code (e.g. `EG`). Case-insensitive. */
  code: string;
  className?: string;
}

/**
 * Renders the 3x2 SVG flag for a two-letter country code at 20x14 by default.
 * The flag is decorative (never emoji); unknown codes fall back to a quiet block.
 */
export function CountryFlag({ code, className }: CountryFlagProps) {
  const normalized = typeof code === 'string' ? code.trim().toUpperCase() : '';
  const Flag = normalized ? FLAG_BY_CODE[normalized] : undefined;

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block h-3.5 w-5 shrink-0 overflow-hidden rounded-[2px] ring-1 ring-border',
        !Flag && 'bg-surface-subtle',
        className,
      )}
    >
      {Flag ? (
        // Inline style beats the parent `[&_svg]:size-*` utilities so the SVG
        // always fills the 20x14 box without being letter-boxed or cropped.
        <Flag aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }} />
      ) : null}
    </span>
  );
}
