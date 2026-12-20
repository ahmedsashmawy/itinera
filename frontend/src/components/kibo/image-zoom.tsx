'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  Maximize2 as ArrowsOutSimpleIcon,
  ChevronLeft as CaretLeftIcon,
  ChevronRight as CaretRightIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export interface KiboGalleryImage {
  src: string;
  alt: string;
  caption?: string;
}

export interface KiboImageZoomProps {
  src: string;
  alt: string;
  caption?: string;
  images?: KiboGalleryImage[];
  initialIndex?: number;
  className?: string;
  /** Above-the-fold gallery images should preload; thumbnails stay lazy. */
  priority?: boolean;
}

/**
 * Accessible lightbox zoom over relative `/uploads/...` or seed imagery.
 * Supports single images as well as multi-image gallery navigation (`ArrowLeft`/`ArrowRight` + thumbnail snap strip).
 */
export function KiboImageZoom({
  src,
  alt,
  caption,
  images,
  initialIndex = 0,
  className,
  priority = false,
}: KiboImageZoomProps) {
  const gallery = React.useMemo<KiboGalleryImage[]>(
    () => (images && images.length > 0 ? images : [{ src, alt, caption }]),
    [images, src, alt, caption],
  );

  const safeInitial = Math.min(Math.max(initialIndex, 0), Math.max(gallery.length - 1, 0));
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(safeInitial);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setActiveIndex(safeInitial);
    }
  };

  const hasMultiple = gallery.length > 1;
  const activeItem = gallery[activeIndex] ?? gallery[0];

  const goPrev = () => {
    setActiveIndex((idx) => (idx - 1 + gallery.length) % gallery.length);
  };

  const goNext = () => {
    setActiveIndex((idx) => (idx + 1) % gallery.length);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Inspect image: ${alt}`}
          className={cn(
            'group relative block aspect-[16/10] w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-surface-subtle focus-visible:outline-2 focus-visible:outline-ring',
            className,
          )}
        >
          <Image
            src={src}
            alt={alt}
            fill
            priority={priority}
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover transition-transform duration-300 [transition-timing-function:var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-foreground/8"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 flex size-8 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-xs backdrop-blur-xs transition-opacity [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <ArrowsOutSimpleIcon aria-hidden="true" className="size-3.5" />
          </span>
        </button>
      </DialogTrigger>
      <DialogContent
        className="max-w-4xl p-4 sm:p-6"
        onKeyDown={(event) => {
          if (!hasMultiple) return;
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            goPrev();
          } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            goNext();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className={activeItem.caption ? undefined : 'sr-only'}>
            {activeItem.caption ?? activeItem.alt}
          </DialogTitle>
          <DialogDescription className={activeItem.caption ? undefined : 'sr-only'}>
            {activeItem.caption
              ? activeItem.alt
              : `Full-size preview of ${activeItem.alt}${hasMultiple ? `. Slide ${activeIndex + 1} of ${gallery.length}. Use arrow keys to navigate.` : '.'}`}
          </DialogDescription>
        </DialogHeader>
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-surface-subtle">
          <Image
            key={activeItem.src}
            src={activeItem.src}
            alt={activeItem.alt}
            fill
            sizes="90vw"
            className="object-contain transition-opacity duration-200"
          />
          {hasMultiple && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Previous image"
                onClick={goPrev}
                className="absolute left-3 top-1/2 size-9 -translate-y-1/2 rounded-full bg-card/90 backdrop-blur-xs"
              >
                <CaretLeftIcon aria-hidden="true" className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Next image"
                onClick={goNext}
                className="absolute right-3 top-1/2 size-9 -translate-y-1/2 rounded-full bg-card/90 backdrop-blur-xs"
              >
                <CaretRightIcon aria-hidden="true" className="size-4" />
              </Button>
              <span
                aria-live="polite"
                aria-atomic="true"
                className="absolute bottom-3 right-3 rounded-full border border-border bg-card/90 px-2.5 py-0.5 font-mono text-xs text-foreground tabular-nums"
              >
                {activeIndex + 1} / {gallery.length}
              </span>
            </>
          )}
        </div>
        {hasMultiple && (
          <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1">
            {gallery.map((item, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={`${item.src}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View image ${idx + 1}: ${item.alt}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={cn(
                    'relative h-14 w-20 shrink-0 snap-start overflow-hidden rounded-md border transition-opacity cursor-pointer',
                    isCurrent
                      ? 'border-primary ring-2 ring-primary/40 opacity-100'
                      : 'border-border opacity-60 hover:opacity-100',
                  )}
                >
                  <Image src={item.src} alt="" fill sizes="80px" className="object-cover" />
                </button>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
