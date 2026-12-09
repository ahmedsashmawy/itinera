import { ImageIcon } from '@phosphor-icons/react/dist/ssr';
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

/** Phones: two photos per row so the zoom affordance never crowds a tiny tile. */
const PHONE_THUMB_LAYOUT: Record<number, string[]> = {
  1: ['col-span-4'],
  2: ['col-span-2', 'col-span-2'],
  3: ['col-span-4', 'col-span-2', 'col-span-2'],
  4: ['col-span-2', 'col-span-2', 'col-span-2', 'col-span-2'],
};

/** Tablets: one row of photos under the hero. */
const TABLET_THUMB_LAYOUT: Record<number, string[]> = {
  1: ['sm:col-span-4'],
  2: ['sm:col-span-2', 'sm:col-span-2'],
  3: ['sm:col-span-2', 'sm:col-span-1', 'sm:col-span-1'],
  4: ['sm:col-span-1', 'sm:col-span-1', 'sm:col-span-1', 'sm:col-span-1'],
};

/**
 * HTL-02: hotel photo mosaic. Every tile opens the shared multi-photo lightbox
 * (`KiboImageZoom images={...}`) at its own index, so keyboard arrows and the
 * thumbnail strip walk the whole gallery from any starting photo.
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
        className="aspect-[16/10] sm:aspect-[21/9]"
      />
    );
  }

  const desktopLayout = DESKTOP_THUMB_LAYOUT[thumbs.length];
  const phoneLayout = PHONE_THUMB_LAYOUT[thumbs.length];
  const tabletLayout = TABLET_THUMB_LAYOUT[thumbs.length];

  return (
    <div className="grid grid-cols-4 gap-2 lg:h-[28rem] lg:grid-rows-2">
      <KiboImageZoom
        src={hero.src}
        alt={hero.alt}
        images={images}
        initialIndex={0}
        className="col-span-4 aspect-[16/10] lg:col-span-2 lg:row-span-2 lg:aspect-auto lg:h-full"
      />
      {thumbs.map((image, index) => (
        <KiboImageZoom
          key={`${image.src}-${index}`}
          src={image.src}
          alt={image.alt}
          images={images}
          initialIndex={index + 1}
          className={cn(
            'aspect-[4/3] lg:aspect-auto lg:h-full',
            phoneLayout[index],
            tabletLayout[index],
            desktopLayout[index],
          )}
        />
      ))}
    </div>
  );
}
