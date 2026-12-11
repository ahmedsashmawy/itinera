'use client';

import { QRCodeSVG } from 'qrcode.react';
import { cn } from '@/lib/utils';

export interface BookingQrCodeProps {
  value: string;
  reference?: string;
  size?: number;
  className?: string;
}

/**
 * Crisp SVG check-in QR code (`qrcode.react`) with a light high-contrast frame
 * so boarding passes and hotel vouchers remain scannable in dark mode.
 */
export function BookingQrCode({
  value,
  reference,
  size = 112,
  className,
}: BookingQrCodeProps) {
  return (
    <figure className={cn('inline-flex flex-col items-center gap-2', className)}>
      <div
        role="img"
        aria-label={reference ? `Check-in QR code for ${reference}` : 'Booking check-in QR code'}
        className="rounded-lg border border-border bg-white p-2.5 shadow-2xs"
      >
        <QRCodeSVG
          value={value}
          size={size}
          level="M"
          bgColor="#ffffff"
          fgColor="#171614"
        />
      </div>
      {reference ? (
        <figcaption className="font-mono text-xs font-medium tracking-wider text-muted-foreground">
          {reference}
        </figcaption>
      ) : null}
    </figure>
  );
}
