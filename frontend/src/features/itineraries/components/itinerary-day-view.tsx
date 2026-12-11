import {
  AirplaneIcon,
  BedIcon,
  BusIcon,
  CalendarDotsIcon,
  CoinsIcon,
} from '@phosphor-icons/react/dist/ssr';
import { Badge } from '@/components/ui/badge';
import { KiboImageZoom, type KiboGalleryImage } from '@/components/kibo/image-zoom';
import type { CityRow } from '@/lib/api/types';
import { formatMoney } from '@/lib/format/money';
import { formatCalendarDate } from '../dates';
import { BUDGET_CATEGORY_LABELS } from '../types';
import type { Activity, CityGroup, ItineraryDay, TransportCost } from '../types';
import { cityName } from './city-group-timeline';

function dayCurrencyTotals(
  day: ItineraryDay,
): Array<{ currency: string; amountMinor: number }> {
  const totals = new Map<string, number>();
  for (const entry of day.budgets) {
    totals.set(entry.currency, (totals.get(entry.currency) ?? 0) + entry.amountMinor);
  }
  for (const activity of day.activities) {
    if (activity.costMinor !== undefined && activity.currency) {
      totals.set(activity.currency, (totals.get(activity.currency) ?? 0) + activity.costMinor);
    }
  }
  return Array.from(totals.entries()).map(([currency, amountMinor]) => ({
    currency,
    amountMinor,
  }));
}

function normalizeUploadUrl(src: string): string {
  try {
    const parsed = new URL(src, 'https://x.local');
    return parsed.pathname.startsWith('/uploads/') ? parsed.pathname : src;
  } catch {
    return src;
  }
}

function ActivityGallery({ activity }: { activity: Activity }) {
  const images = activity.images ?? [];
  if (images.length === 0) return null;

  const gallery: KiboGalleryImage[] = images.map((src, index) => ({
    src: normalizeUploadUrl(src),
    alt: `${activity.name} photo ${index + 1}`,
  }));

  return (
    <span className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-4">
      {gallery.map((image, index) => (
        <KiboImageZoom
          key={`${image.src}-${index}`}
          src={image.src}
          alt={image.alt}
          images={gallery}
          initialIndex={index}
          className="aspect-[4/3]"
        />
      ))}
    </span>
  );
}

function ReadOnlyDay({
  day,
  cities,
  transports,
}: {
  day: ItineraryDay;
  cities: CityRow[];
  transports: TransportCost[];
}) {
  const spend = dayCurrencyTotals(day);

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <p className="flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-primary">
            <CalendarDotsIcon className="size-3.5" aria-hidden="true" />
            Day {day.order}
          </p>
          <h4 className="font-display text-lg font-semibold text-foreground">
            {cityName(cities, day.cityId)}
          </h4>
        </div>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {formatCalendarDate(day.dayDate, {
            weekday: 'long',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      </header>

      {day.notes && (
        <p className="text-sm leading-relaxed text-muted-foreground">{day.notes}</p>
      )}

      {day.activities.length > 0 && (
        <ol className="flex flex-col gap-3">
          {day.activities.map((activity) => (
            <li key={activity._id} className="flex gap-3">
              <span className="w-12 shrink-0 pt-0.5 text-right font-mono text-xs tabular-nums text-muted-foreground">
                {activity.time ?? '—'}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1 border-l border-border pl-3">
                <span className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-medium text-foreground">{activity.name}</span>
                  {activity.costMinor !== undefined && activity.currency && (
                    <Badge variant="outline" className="font-mono tabular-nums">
                      {formatMoney(activity.costMinor, activity.currency)}
                    </Badge>
                  )}
                </span>
                {activity.description && (
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {activity.description}
                  </span>
                )}
                <ActivityGallery activity={activity} />
              </span>
            </li>
          ))}
        </ol>
      )}

      {day.budgets.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-border pt-2">
          {day.budgets.map((entry) => (
            <Badge key={entry._id} variant="secondary" className="font-mono tabular-nums">
              {BUDGET_CATEGORY_LABELS[entry.category]} ·{' '}
              {formatMoney(entry.amountMinor, entry.currency)}
            </Badge>
          ))}
        </div>
      )}

      {transports.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-border pt-2">
          {transports.map((cost) => (
            <p
              key={cost._id}
              className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
            >
              <BusIcon className="size-3.5" aria-hidden="true" />
              <span className="capitalize">{cost.mode}</span>: {cityName(cities, cost.fromCityId)}{' '}
              → {cityName(cities, cost.toCityId)}
              <span className="ml-auto font-mono tabular-nums text-foreground">
                {formatMoney(cost.amountMinor, cost.currency)}
              </span>
            </p>
          ))}
        </div>
      )}

      {day.linkedBookings.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-border pt-2">
          {day.linkedBookings.map((link) => (
            <Badge key={link._id} variant="confirmed">
              {link.bookingType === 'flight' ? (
                <AirplaneIcon className="size-3" aria-hidden="true" />
              ) : (
                <BedIcon className="size-3" aria-hidden="true" />
              )}
              {link.bookingType === 'flight' ? 'Flight' : 'Hotel'} ·{' '}
              {formatMoney(link.amountMinor, link.currency)}
            </Badge>
          ))}
        </div>
      )}

      {spend.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
          <CoinsIcon className="size-3.5" aria-hidden="true" />
          Day spend
          {spend.map((row) => (
            <span key={row.currency} className="font-mono tabular-nums text-foreground">
              {formatMoney(row.amountMinor, row.currency)}
            </span>
          ))}
        </p>
      )}
    </article>
  );
}

/**
 * ITN-09 read view: the server's consecutive-day `cityGroups` decide the
 * chapters, so the timetable can never disagree with the budget breakdown.
 */
export function ItineraryDayView({
  days,
  groups,
  transports,
  cities,
}: {
  days: ItineraryDay[];
  groups: CityGroup[];
  transports: TransportCost[];
  cities: CityRow[];
}) {
  if (days.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
        <p className="font-display text-base font-semibold text-foreground">No days planned</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This itinerary has no days yet. Days, activities and budgets are added in the editor.
        </p>
      </div>
    );
  }

  const byId = new Map(days.map((day) => [day._id, day]));

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => {
        const groupDays = group.dayIds
          .map((dayId) => byId.get(dayId))
          .filter((day): day is ItineraryDay => Boolean(day));
        if (groupDays.length === 0) return null;

        return (
          <section key={`${group.groupIndex}-${group.cityId}`} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary font-mono text-xs text-primary-foreground">
                  {group.groupIndex + 1}
                </span>
                {cityName(cities, group.cityId)}
              </h3>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {group.dayCount} {group.dayCount === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="relative">
              <span
                className="pointer-events-none absolute inset-y-2 left-3 w-px bg-border"
                aria-hidden="true"
              />
              <ol className="flex flex-col gap-3">
                {groupDays.map((day) => (
                  <li key={day._id} className="relative pl-8">
                    <span
                      className="absolute left-3 top-5 size-2.5 -translate-x-1/2 rounded-full border-2 border-card bg-primary"
                      aria-hidden="true"
                    />
                    <ReadOnlyDay
                      day={day}
                      cities={cities}
                      transports={transports.filter((cost) => cost.dayId === day._id)}
                    />
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      })}
    </div>
  );
}
