'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight as ArrowUpRightIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PLATFORM_CURRENCY } from '@/lib/format/money';
import { Separator } from '@/components/ui/separator';
import { ViewTransitionLink } from '@/components/shared/motion-primitives';
import {
  CartographicGlobe,
  type GlobeAirport,
  type GlobeCorridor,
} from './cartographic-globe';

export interface CorridorItem {
  id: string;
  code: string;
  route: string;
  zone: string;
  departureTz: string;
  arrivalTz: string;
  destinationCity: string;
  localCurrency: string;
  href: string;
  fromCode: string;
  toCode: string;
  distanceLabel: string;
  durationLabel: string;
}

const GLOBE_AIRPORTS: readonly GlobeAirport[] = [
  { code: 'JFK', lonLat: [-73.78, 40.64] },
  { code: 'LHR', lonLat: [-0.45, 51.47] },
  { code: 'CDG', lonLat: [2.55, 49.01] },
  { code: 'CAI', lonLat: [31.41, 30.12] },
  { code: 'DXB', lonLat: [55.36, 25.25] },
  { code: 'HND', lonLat: [139.78, 35.55] },
];

const CORRIDORS: CorridorItem[] = [
  {
    id: 'cai-lhr',
    code: 'CAI → LHR',
    route: 'Cairo to London',
    zone: 'EET · GMT',
    departureTz: 'Africa/Cairo',
    arrivalTz: 'Europe/London',
    destinationCity: 'London',
    localCurrency: 'GBP',
    href: '/flights?departureAirportId=CAI&arrivalAirportId=LHR',
    fromCode: 'CAI',
    toCode: 'LHR',
    distanceLabel: '3,520 km',
    durationLabel: '~5h 15m',
  },
  {
    id: 'cai-jfk',
    code: 'CAI → JFK',
    route: 'Cairo to New York',
    zone: 'EET · EST',
    departureTz: 'Africa/Cairo',
    arrivalTz: 'America/New_York',
    destinationCity: 'New York',
    localCurrency: PLATFORM_CURRENCY,
    href: '/flights?departureAirportId=CAI&arrivalAirportId=JFK',
    fromCode: 'CAI',
    toCode: 'JFK',
    distanceLabel: '9,020 km',
    durationLabel: '~11h 45m',
  },
  {
    id: 'lhr-hnd',
    code: 'LHR → HND',
    route: 'London to Tokyo',
    zone: 'GMT · JST',
    departureTz: 'Europe/London',
    arrivalTz: 'Asia/Tokyo',
    destinationCity: 'Tokyo',
    localCurrency: 'JPY',
    href: '/flights?departureAirportId=LHR&arrivalAirportId=HND',
    fromCode: 'LHR',
    toCode: 'HND',
    distanceLabel: '9,580 km',
    durationLabel: '~12h 10m',
  },
  {
    id: 'cdg-dxb',
    code: 'CDG → DXB',
    route: 'Paris to Dubai',
    zone: 'CET · GST',
    departureTz: 'Europe/Paris',
    arrivalTz: 'Asia/Dubai',
    destinationCity: 'Dubai',
    localCurrency: 'AED',
    href: '/flights?departureAirportId=CDG&arrivalAirportId=DXB',
    fromCode: 'CDG',
    toCode: 'DXB',
    distanceLabel: '5,250 km',
    durationLabel: '~6h 50m',
  },
];

const GLOBE_CORRIDORS: readonly GlobeCorridor[] = CORRIDORS.map((corridor) => ({
  id: corridor.id,
  code: corridor.code,
  from: corridor.fromCode,
  to: corridor.toCode,
  distanceLabel: corridor.distanceLabel,
  durationLabel: corridor.durationLabel,
}));

function formatAirportClock(timestampMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(timestampMs);
}

/**
 * Interactive 3D Cartographic Globe + Direct Route Board with live airport clocks
 * and a connected-workspace preview strip synchronized to corridor hover/focus.
 */
/** The board is a curated example set; the date matches the seeded demo flights. */
function routeHref(corridor: CorridorItem, departureDate: string): string {
  return `${corridor.href}&departureDate=${encodeURIComponent(departureDate)}`;
}

export function CartographicHero({ departureDate }: { departureDate: string }) {
  const router = useRouter();
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const initialTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);

  const activeCorridor = CORRIDORS.find((c) => c.id === activeId) ?? null;
  const preview = activeCorridor ?? CORRIDORS[0];

  const handleSelectCorridor = React.useCallback(
    (id: string) => {
      const corridor = CORRIDORS.find((c) => c.id === id);
      if (corridor) {
        router.push(routeHref(corridor, departureDate));
      }
    },
    [departureDate, router],
  );

  return (
    <aside className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
      <div className="border-b border-border">
        <CartographicGlobe
          airports={GLOBE_AIRPORTS}
          corridors={GLOBE_CORRIDORS}
          activeCorridorId={activeId}
          nowMs={nowMs}
          onSelectCorridor={handleSelectCorridor}
        />
      </div>

      <div className="px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
              Sample routes
            </h2>
            <p className="text-xs text-muted-foreground">
              Example searches from the demo catalog.
            </p>
          </div>
          <span
            data-testid="live-clocks-badge"
            className="text-xs font-medium text-muted-foreground"
          >
            Live airport clocks
          </span>
        </div>
        <Separator />
        <ul className="divide-y divide-border">
          {CORRIDORS.map((corridor) => {
            const isHighlighted = activeId === corridor.id;
            const clockLabel =
              nowMs === null
                ? corridor.zone
                : `${formatAirportClock(nowMs, corridor.departureTz)} → ${formatAirportClock(nowMs, corridor.arrivalTz)}`;

            return (
              <li key={corridor.code}>
                <ViewTransitionLink
                  href={routeHref(corridor, departureDate)}
                  onMouseEnter={() => setActiveId(corridor.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onFocus={() => setActiveId(corridor.id)}
                  onBlur={() => setActiveId(null)}
                  className={cn(
                    'group flex items-center justify-between gap-3 py-2.5 transition-colors',
                    isHighlighted ? 'text-primary' : 'hover:text-primary',
                  )}
                >
                  <div className="flex flex-col gap-1">
                    <span
                      className={cn(
                        'font-mono text-sm font-medium transition-colors',
                        isHighlighted
                          ? 'text-accent-strong'
                          : 'text-foreground group-hover:text-primary',
                      )}
                    >
                      {corridor.code}
                    </span>
                    <span className="text-xs text-muted-foreground">{corridor.route}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="flex flex-col items-end">
                      <span
                        data-testid={`corridor-clock-${corridor.id}`}
                        className="font-mono text-xs text-foreground tabular-nums"
                      >
                        {clockLabel}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {corridor.zone}
                      </span>
                    </div>
                    <ArrowUpRightIcon aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 [transition-timing-function:var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5 group-hover:text-accent motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0" />
                  </div>
                </ViewTransitionLink>
              </li>
            );
          })}
        </ul>
      </div>

      <div
        data-testid="workspace-preview"
        className="border-t border-border bg-surface-subtle/40 px-5 py-3 sm:px-6"
      >
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          Connected workspace for{' '}
          <span className="font-mono text-foreground">{preview.code}</span>
        </p>
        <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Flight leg</span>
            <span className="text-xs font-medium text-foreground">10-min seat hold</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Stay</span>
            <span className="text-xs font-medium text-foreground">
              {preview.destinationCity} room hold
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Itinerary</span>
            <span className="text-xs font-medium text-foreground">
              Day 1 · <span className="font-mono">{preview.localCurrency}</span> FX
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
