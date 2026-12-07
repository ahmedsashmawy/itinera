'use client';

import * as React from 'react';
import Image from 'next/image';
import { ExpandIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export interface KiboImageZoomProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}

/**
 * Accessible lightbox zoom over relative `/uploads/...` or seed imagery.
 */
export function KiboImageZoom({ src, alt, caption, className }: KiboImageZoomProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            'group relative block aspect-[16/10] w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-surface-subtle focus-visible:outline-2 focus-visible:outline-ring',
            className,
          )}
        >
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover transition-transform duration-300 [transition-timing-function:var(--ease-out)] group-hover:scale-[1.02]"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 flex size-8 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-xs backdrop-blur-xs transition-opacity group-hover:opacity-100 sm:opacity-0"
          >
            <ExpandIcon className="size-3.5" />
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className={caption ? undefined : 'sr-only'}>{caption ?? alt}</DialogTitle>
          {caption && <DialogDescription>{alt}</DialogDescription>}
        </DialogHeader>
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-surface-subtle">
          <Image src={src} alt={alt} fill sizes="90vw" className="object-contain" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
