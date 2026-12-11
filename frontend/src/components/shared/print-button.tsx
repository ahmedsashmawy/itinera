'use client';

import * as React from 'react';
import { useReactToPrint } from 'react-to-print';
import { PrinterIcon } from '@phosphor-icons/react';
import { Button, type ButtonProps } from '@/components/ui/button';

export interface PrintButtonProps {
  contentRef: React.RefObject<HTMLElement | null>;
  documentTitle?: string;
  label?: string;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
}

/**
 * One-click print / Save-as-PDF button (`react-to-print`) for itinerary and booking summaries.
 */
export function PrintButton({
  contentRef,
  documentTitle = 'Meridian Trip Summary',
  label = 'Print / Save PDF',
  variant = 'outline',
  size = 'default',
  className,
}: PrintButtonProps) {
  const handlePrint = useReactToPrint({
    contentRef,
    documentTitle,
  });

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={() => handlePrint()}
      className={className}
    >
      <PrinterIcon aria-hidden="true" className="size-4" />
      <span>{label}</span>
    </Button>
  );
}
