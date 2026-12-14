'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface FormErrorSummaryItem {
  fieldId: string;
  label: string;
}

export interface FormErrorSummaryProps {
  errors: FormErrorSummaryItem[];
  submitCount: number;
  headingAs?: 'h2' | 'h3';
  className?: string;
}

/**
 * Accessible form-level error summary shown after failed submission when two or
 * more fields have validation errors. Links directly to each field without
 * duplicating inline error messages.
 */
export function FormErrorSummary({
  errors,
  submitCount,
  headingAs = 'h2',
  className,
}: FormErrorSummaryProps) {
  const headingId = React.useId();
  const summaryRef = React.useRef<HTMLDivElement>(null);
  const prevSubmitCountRef = React.useRef(submitCount);
  const Heading = headingAs;

  React.useEffect(() => {
    if (submitCount > prevSubmitCountRef.current && errors.length >= 2) {
      summaryRef.current?.focus();
    }
    prevSubmitCountRef.current = submitCount;
  }, [submitCount, errors.length]);

  if (submitCount === 0 || errors.length < 2) {
    return null;
  }

  return (
    <div
      ref={summaryRef}
      role="alert"
      tabIndex={-1}
      aria-labelledby={headingId}
      className={cn(
        'animate-itinera-in rounded-lg border border-status-danger-border bg-status-danger-bg p-3.5 text-sm text-status-danger focus:outline-2 focus:outline-offset-2 focus:outline-ring',
        className,
      )}
    >
      <Heading id={headingId} className="font-semibold leading-snug">
        Please fix the following fields
      </Heading>
      <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-xs">
        {errors.map((item) => (
          <li key={item.fieldId}>
            <a
              href={`#${item.fieldId}`}
              onClick={(event) => {
                event.preventDefault();
                const target = document.getElementById(item.fieldId);
                target?.focus();
                target?.scrollIntoView({ block: 'nearest' });
              }}
              className="inline-flex min-h-6 items-center py-0.5 font-medium underline underline-offset-2 hover:opacity-85"
            >
              Review {item.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
