'use client';

import { ImageIcon } from '@phosphor-icons/react';
import {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  useCarousel,
} from '@/components/ui/carousel';
import { KiboImageZoom, type KiboGalleryImage } from '@/components/kibo/image-zoom';
import { cn } from '@/lib/utils';

export interface HotelGalleryProps {
  hotelName: string;
  images: KiboGalleryImage[];
}

/** Desktop spans for the photos beside the hero, by how many there are (max 4 shown). */
const DESKTOP_THUMB_LAYOUT: Record<number, string[]> = {
  1: ['lg:col-span-2 lg:row-span-2'],
  2: ['lg:col-span-2', 'lg:col-span-2'],
  3: ['lg:col-span-2', 'lg:col-span-1', 'lg:col-span-1'],
  4: ['lg:col-span-1', 'lg:col-span-1', 'lg:col-span-1', 'lg:col-span-1'],
};

function MobileCarouselControls({ total }: { total: number }) {
  const { selectedIndex } = useCarousel();

  return (
    <div className="mt-2.5 flex items-center justify-between gap-3">
      <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
        {selectedIndex + 1} / {total}
      </span>
      <CarouselDots />
      <div className="flex items-center gap-1.5">
        <CarouselPrevious />
        <CarouselNext />
      </div>
    </div>
  );
}

/**
 * HTL-02: hotel photo mosaic on desktop (`lg+`) and physics-based swipeable Embla
 * carousel on mobile/tablet (`<lg`). Every tile opens the shared multi-photo
 * lightbox (`KiboImageZoom images={...}`) at its own index.
 */
export function HotelGallery({ hotelName, images }: HotelGalleryProps) {
  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-subtle text-center sm:aspect-[21/9]">
        <ImageIcon aria-hidden="true" weight="duotone" className="size-8 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">No photos yet</p>
        <p className="max-w-xs text-xs text-muted-foreground">
          {hotelName} has not published any photos.
        </p>
      </div>
    );
  }

  const [hero, ...rest] = images;
  const thumbs = rest.slice(0, 4);

  if (thumbs.length === 0) {
    return (
      <KiboImageZoom
        src={hero.src}
        alt={hero.alt}
        images={images}
        initialIndex={0}
        priority
        className="aspect-[16/10] sm:aspect-[21/9]"
      />
    );
  }

  const desktopLayout = DESKTOP_THUMB_LAYOUT[thumbs.length];

  return (
    <>
      <div className="lg:hidden">
        <Carousel opts={{ align: 'start', loop: false }}>
          <CarouselContent>
            {images.map((image, index) => (
              <CarouselItem key={`${image.src}-${index}`}>
                <KiboImageZoom
                  src={image.src}
                  alt={image.alt}
                  images={images}
                  initialIndex={index}
                  priority={index === 0}
                  className="aspect-[16/10]"
                />
              </CarouselItem>
            ))}
          </CarouselContent>
          <MobileCarouselControls total={images.length} />
        </Carousel>
      </div>

      <div className="hidden lg:grid lg:h-[28rem] lg:grid-cols-4 lg:grid-rows-2 lg:gap-2">
        <KiboImageZoom
          src={hero.src}
          alt={hero.alt}
          images={images}
          initialIndex={0}
          priority
          className="col-span-2 row-span-2 aspect-auto h-full"
        />
        {thumbs.map((image, index) => (
          <KiboImageZoom
            key={`${image.src}-${index}`}
            src={image.src}
            alt={image.alt}
            images={images}
            initialIndex={index + 1}
            className={cn('aspect-auto h-full', desktopLayout[index])}
          />
        ))}
      </div>
    </>
  );
}
