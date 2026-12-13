'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowUpRightIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { PLATFORM_CURRENCY } from '@/lib/format/money';
import { Separator } from '@/components/ui/separator';
import { ViewTransitionLink } from '@/components/shared/motion-primitives';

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
  from: { code: string; x: number; y: number };
  to: { code: string; x: number; y: number };
  arcPath: string;
  arcLength: number;
  delayMs: number;
}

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
    from: { code: 'CAI', x: 266, y: 150 },
    to: { code: 'LHR', x: 194, y: 66 },
    arcPath: 'M 266 150 Q 214 96 194 66',
    arcLength: 120,
    delayMs: 80,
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
    from: { code: 'CAI', x: 266, y: 150 },
    to: { code: 'JFK', x: 72, y: 106 },
    arcPath: 'M 266 150 Q 156 54 72 106',
    arcLength: 230,
    delayMs: 170,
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
    from: { code: 'LHR', x: 194, y: 66 },
    to: { code: 'HND', x: 418, y: 102 },
    arcPath: 'M 194 66 Q 312 18 418 102',
    arcLength: 255,
    delayMs: 260,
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
    from: { code: 'CDG', x: 214, y: 84 },
    to: { code: 'DXB', x: 324, y: 168 },
    arcPath: 'M 214 84 Q 278 106 324 168',
    arcLength: 145,
    delayMs: 350,
  },
];

const HUB_LABELS: Array<{ code: string; x: number; y: number; dx: number; dy: number }> = [
  { code: 'JFK', x: 72, y: 106, dx: -12, dy: 20 },
  { code: 'LHR', x: 194, y: 66, dx: -16, dy: -12 },
  { code: 'CDG', x: 214, y: 84, dx: 12, dy: 4 },
  { code: 'CAI', x: 266, y: 150, dx: -12, dy: 20 },
  { code: 'DXB', x: 324, y: 168, dx: 10, dy: 4 },
  { code: 'HND', x: 418, y: 102, dx: -14, dy: 20 },
];

function formatAirportClock(timestampMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(timestampMs);
}

/**
 * Pure Cartographic SVG Atlas + Direct Route Board with live airport clocks
 * and a connected-workspace preview strip synchronized to corridor hover/focus.
 */
/** The board is a curated example set; the date matches the seeded demo flights. */
function routeHref(corridor: CorridorItem, departureDate: string): string {
  return `${corridor.href}&departureDate=${encodeURIComponent(departureDate)}`;
}

export function CartographicHero({ departureDate }: { departureDate: string }) {
  const router = useRouter();
  const heroRef = React.useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start end', 'end start'],
  });
  const mapY = useTransform(scrollYProgress, [0, 1], [-6, 6]);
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

  return (
    <aside
      ref={heroRef}
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]"
    >
      <div className="overflow-hidden border-b border-border bg-surface-subtle/55 px-4 py-2.5 sm:px-5 sm:py-3">
        <m.div style={shouldReduceMotion ? undefined : { y: mapY }}>
          <svg viewBox="0 0 480 210" aria-hidden="true" className="h-auto max-h-[120px] w-full select-none sm:max-h-[175px]">
          {/* Coordinate graticule hairlines */}
          <g stroke="var(--border)" strokeWidth="1" strokeOpacity="0.85">
            <line x1="0" y1="52" x2="480" y2="52" />
            <line x1="0" y1="105" x2="480" y2="105" />
            <line x1="0" y1="158" x2="480" y2="158" />
            <line x1="96" y1="0" x2="96" y2="210" />
            <line x1="192" y1="0" x2="192" y2="210" />
            <line x1="288" y1="0" x2="288" y2="210" />
            <line x1="384" y1="0" x2="384" y2="210" />
          </g>

          {/* Itinera orbital reticle */}
          <circle
            cx="240"
            cy="105"
            r="74"
            fill="none"
            stroke="var(--border)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <circle
            cx="240"
            cy="105"
            r="138"
            fill="none"
            stroke="var(--border)"
            strokeWidth="0.75"
            strokeOpacity="0.6"
          />

          {/* Great-circle flight arcs */}
          {CORRIDORS.map((corridor) => {
            const isHighlighted = activeId === corridor.id;
            const isDimmed = activeId !== null && !isHighlighted;

            return (
              <path
                key={corridor.id}
                d={corridor.arcPath}
                fill="none"
                stroke={isHighlighted ? 'var(--accent)' : 'var(--primary)'}
                strokeWidth={isHighlighted ? 2.6 : 1.75}
                strokeLinecap="round"
                strokeOpacity={isDimmed ? 0.22 : isHighlighted ? 1 : 0.78}
                className="itinera-arc-path cursor-pointer transition-[stroke,stroke-width,stroke-opacity] duration-200 [transition-timing-function:var(--ease-out)]"
                style={
                  {
                    '--arc-length': corridor.arcLength,
                    animationDelay: `${corridor.delayMs}ms`,
                  } as React.CSSProperties
                }
                onMouseEnter={() => setActiveId(corridor.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => router.push(routeHref(corridor, departureDate))}
              />
            );
          })}

          {/* Airport hubs & coordinates */}
          {HUB_LABELS.map((hub) => {
            const isEndpoint =
              activeCorridor?.from.code === hub.code || activeCorridor?.to.code === hub.code;
            const isDimmed = activeCorridor !== null && !isEndpoint;

            return (
              <g
                key={hub.code}
                className="transition-opacity duration-200"
                style={{ opacity: isDimmed ? 0.38 : 1 }}
              >
                {isEndpoint && (
                  <circle
                    cx={hub.x}
                    cy={hub.y}
                    r="7"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="1.5"
                    className="itinera-hub-pulse"
                  />
                )}
                <circle
                  cx={hub.x}
                  cy={hub.y}
                  r={isEndpoint ? 5 : 3.75}
                  fill={isEndpoint ? 'var(--accent)' : 'var(--primary)'}
                  stroke="var(--card)"
                  strokeWidth="1.5"
                />
                <text
                  x={hub.x + hub.dx}
                  y={hub.y + hub.dy}
                  fill={isEndpoint ? 'var(--foreground)' : 'var(--muted-foreground)'}
                  fontSize="12"
                  fontWeight={isEndpoint ? '600' : '500'}
                  className="font-mono"
                >
                  {hub.code}
                </text>
              </g>
            );
          })}
          </svg>
        </m.div>
      </div>

      <div className="px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <div className="flex flex-col gap-0.5">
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
            Live Airport Clocks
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
                  <div className="flex flex-col gap-0.5">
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
                    <ArrowUpRightIcon aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 [transition-timing-function:var(--ease-out)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0" />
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
        <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-muted-foreground">Flight leg</span>
            <span className="text-xs font-medium text-foreground">10-min seat hold</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-muted-foreground">Stay</span>
            <span className="text-xs font-medium text-foreground">
              {preview.destinationCity} room hold
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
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
