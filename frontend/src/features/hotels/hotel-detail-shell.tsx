import * as React from 'react';
import Link from 'next/link';
import {
  CheckIcon,
  ClockIcon,
  InfoIcon,
  MapPinIcon,
  ProhibitIcon,
  StarIcon,
  WarningIcon,
} from '@phosphor-icons/react/dist/ssr';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  countryName,
  describeCancellationTiers,
  formatRating,
  humanizeCityId,
  starClassLabel,
  toGalleryImages,
} from './hotel-format';
import { HotelGallery } from './hotel-gallery';
import type { HotelView } from './hotel-types';

export interface HotelDetailShellProps {
  hotel: HotelView;
  /** Why the dates in the link were not used (bad link, past check-in, too long). */
  stayNotice?: string;
  /** P5 BON-02 `<FavouriteToggle targetType="hotel" />` mount. */
  favouriteSlot?: React.ReactNode;
  /** P6 `<AvailableRoomsBookingPanel />` mount (HTL-15, HTL-16, HTL-18). */
  bookingSlot: React.ReactNode;
  /** P6 `<HotelReviewsSection />` mount (HTL-24, HTL-26). */
  reviewsSlot: React.ReactNode;
}

/**
 * HTL-02 host shell for `/hotels/[id]`: profile, photos, amenities, check-in and
 * check-out times and the cancellation policy, rendered on the server. Booking,
 * reviews and favourites are client islands owned by other lanes, passed as slots.
 */
export function HotelDetailShell({
  hotel,
  stayNotice,
  favouriteSlot,
  bookingSlot,
  reviewsSlot,
}: HotelDetailShellProps) {
  const city = humanizeCityId(hotel.cityId);
  const country = countryName(hotel.countryCode);
  const images = toGalleryImages(hotel);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/hotels">Hotels</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>{city}</BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate">{hotel.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
            {hotel.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1" title={starClassLabel(hotel.starClass)}>
              <span className="sr-only">{starClassLabel(hotel.starClass)}</span>
              {Array.from({ length: hotel.starClass }, (_, index) => (
                <StarIcon key={index} aria-hidden="true" weight="fill" className="size-4 text-accent" />
              ))}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
              <span className="break-words">
                {hotel.address}, {city}, {country}
              </span>
            </span>
            <span className="text-foreground">
              {formatRating(hotel.ratingAvg, hotel.ratingCount)}
            </span>
          </div>
        </div>
        {favouriteSlot ? <div className="shrink-0">{favouriteSlot}</div> : null}
      </header>

      {!hotel.isActive && (
        <Alert variant="warning">
          <ProhibitIcon aria-hidden="true" />
          <AlertTitle>Not taking new reservations</AlertTitle>
          <AlertDescription>
            This hotel is currently unavailable for booking. Confirmed reservations remain valid.
          </AlertDescription>
        </Alert>
      )}

      {stayNotice && (
        <Alert variant="warning" role="status">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>We could not check those dates</AlertTitle>
          <AlertDescription>{stayNotice} The hotel details below are still current.</AlertDescription>
        </Alert>
      )}

      <HotelGallery hotelName={hotel.name} images={images} />

      {/* The booking panel comes first in reading order so phones reach it right after the
          photos; on desktop it moves to the sticky right column. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-12">
        <aside
          aria-label="Book a stay"
          className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start"
        >
          {bookingSlot}
        </aside>

        <div className="flex min-w-0 flex-col gap-10 lg:col-start-1 lg:row-start-1">
          <section aria-labelledby="hotel-about-heading" className="flex flex-col gap-3">
            <h2 id="hotel-about-heading" className="font-display text-2xl font-semibold text-foreground">
              About the stay
            </h2>
            <p className="max-w-[68ch] whitespace-pre-line text-base leading-relaxed text-foreground">
              {hotel.description ?? `${hotel.name} has not added a description yet.`}
            </p>
          </section>

          <section aria-labelledby="hotel-amenities-heading" className="flex flex-col gap-3">
            <h2 id="hotel-amenities-heading" className="font-display text-2xl font-semibold text-foreground">
              Amenities
            </h2>
            {hotel.amenities.length > 0 ? (
              <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {hotel.amenities.map((amenity) => (
                  <li key={amenity} className="flex items-center gap-2 text-sm text-foreground">
                    <CheckIcon aria-hidden="true" weight="bold" className="size-4 shrink-0 text-primary" />
                    {amenity}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No amenities listed.</p>
            )}
          </section>

          <HotelPolicies hotel={hotel} />
        </div>
      </div>

      {reviewsSlot}
    </div>
  );
}

function HotelPolicies({ hotel }: { hotel: HotelView }) {
  const { rows, noRefundWindow } = describeCancellationTiers(hotel.cancellationTiers);
  const timesSet = Boolean(hotel.checkInTime && hotel.checkOutTime);

  return (
    <section aria-labelledby="hotel-policies-heading" className="flex flex-col gap-5">
      <h2 id="hotel-policies-heading" className="font-display text-2xl font-semibold text-foreground">
        House policies
      </h2>

      <dl className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
          <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ClockIcon aria-hidden="true" className="size-3.5" />
            Check-in from
          </dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-foreground">
            {hotel.checkInTime ?? 'Not set'}
          </dd>
        </div>
        <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
          <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ClockIcon aria-hidden="true" className="size-3.5" />
            Check-out until
          </dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-foreground">
            {hotel.checkOutTime ?? 'Not set'}
          </dd>
        </div>
      </dl>
      <p className="-mt-2 text-xs text-muted-foreground">
        {timesSet
          ? `Times are local to the hotel (${hotel.timeZone}).`
          : 'The hotel has not published its check-in and check-out times yet, so it cannot take bookings.'}
      </p>

      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold text-foreground">Cancellation policy</h3>
        {rows.length > 0 ? (
          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full text-sm">
              <caption className="sr-only">Refund by how early you cancel</caption>
              <thead className="bg-surface-subtle text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    When you cancel
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Refund
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {rows.map((row) => (
                  <tr key={row.daysBefore}>
                    <td className="px-4 py-3 text-foreground">{row.window}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-foreground">
                      {row.refundPercent}%
                    </td>
                  </tr>
                ))}
                {noRefundWindow && (
                  <tr>
                    <td className="px-4 py-3 text-foreground">{noRefundWindow}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-foreground">
                      0%
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="inline-flex items-start gap-2 text-sm text-muted-foreground">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Non-refundable: cancelling a confirmed reservation returns no money.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Days are counted to the check-in date in the hotel&apos;s time zone. The policy in force when you
          book is the one that applies to your reservation.
        </p>
      </div>
    </section>
  );
}
