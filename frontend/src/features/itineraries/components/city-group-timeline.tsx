import Link from 'next/link';
import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/ssr';
import type { CityRow } from '@/lib/api/types';
import { Badge } from '@/components/ui/badge';
import { formatMoney } from '@/lib/format/money';
import { formatCalendarRange } from '../dates';
import type { CityGroup } from '../types';

export function cityName(cities: CityRow[], cityId: string): string {
  return cities.find((city) => city._id === cityId)?.name ?? cityId;
}

/**
 * ITN-09: renders the server-derived `cityGroups` verbatim. There is no
 * competing client-side grouping, so the timeline, the day view and (later) the
 * hotel finder always agree on what a city chapter is.
 */
export function CityGroupTimeline({
  groups,
  cities,
  hrefForGroup,
}: {
  groups: CityGroup[];
  cities: CityRow[];
  hrefForGroup?: (group: CityGroup) => string;
}) {
  if (groups.length === 0) return null;

  return (
    <section className="flex flex-col gap-2" aria-labelledby="city-chapters-heading">
      <h2 id="city-chapters-heading" className="font-display text-lg font-semibold text-foreground">
        City chapters
      </h2>
      <ol className="flex flex-col gap-2">
        {groups.map((group) => {
          const subtotals = Object.entries(group.subtotalByCurrency).filter(
            ([, amount]) => amount > 0,
          );
          const body = (
            <>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-primary-foreground">
                {group.groupIndex + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-display text-base font-semibold text-foreground">
                    {cityName(cities, group.cityId)}
                  </span>
                  <Badge variant="secondary">
                    {group.dayCount} {group.dayCount === 1 ? 'day' : 'days'}
                  </Badge>
                </span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {formatCalendarRange(group.fromDate, group.toDate)}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-0.5">
                {subtotals.length === 0 ? (
                  <span className="text-xs text-muted-foreground">No spend yet</span>
                ) : (
                  subtotals.map(([currency, amount]) => (
                    <span
                      key={currency}
                      className="font-mono text-xs font-medium tabular-nums text-foreground"
                    >
                      {formatMoney(amount, currency)}
                    </span>
                  ))
                )}
                {hrefForGroup && (
                  <ArrowUpRightIcon
                    className="size-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
              </span>
            </>
          );

          return (
            <li key={`${group.groupIndex}-${group.cityId}`}>
              {hrefForGroup ? (
                <Link
                  href={hrefForGroup(group)}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5 transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:border-input [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-subtle/60"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5">
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
