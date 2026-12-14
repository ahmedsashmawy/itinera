'use client';

import * as React from 'react';
import { useReactToPrint } from 'react-to-print';
import { Button, type ButtonProps } from '@/components/ui/button';
import { PrinterIcon } from '@/components/icons/printer-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';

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
  documentTitle = 'Itinera Trip Summary',
  label = 'Print / Save PDF',
  variant = 'outline',
  size = 'default',
  className,
}: PrintButtonProps) {
  const handlePrint = useReactToPrint({
    contentRef,
    documentTitle,
  });
  const { ref, triggerProps } = useIconTrigger();

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={() => handlePrint()}
      className={className}
      {...triggerProps}
    >
      <PrinterIcon
        ref={ref}
        size={16}
        aria-hidden="true"
        className="size-4"
      />
      <span>{label}</span>
    </Button>
  );
}
