import Link from 'next/link';
import {
  ArrowRight as ArrowRightIcon,
  Briefcase as BriefcaseIcon,
  CircleDollarSign as CurrencyCircleDollarIcon,
  Lock as LockIcon,
  ShieldCheck as ShieldCheckIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { EmptyState } from '@/components/shared/empty-state';
import { FlightTimelineMeta } from './flight-timeline-meta';

export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';
export type FlightStatus = 'scheduled' | 'departed' | 'cancelled';

export interface FlightDetailCabin {
  id: string;
  cabinClass: CabinClass;
  capacity: number;
  available: number;
  held: number;
  priceMinor: number;
  freeBags: number;
  maxBagKg: number;
}

export interface FlightDetailAirport {
  id: string;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
}

export interface FlightBaggagePolicy {
  freeBags: number;
  maxBagKg: number;
  extraBagPriceMinor: number;
  maxExtraBags: number;
}

export interface FlightCancellationTier {
  daysBefore: number;
  refundPercent: number;
}

/** `GET /api/flights/:id` — the public FLT-17 detail payload. */
export interface FlightDetail {
  id: string;
  airlineId: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
  arrivalUtc: string;
  durationMin: number;
  status: FlightStatus;
  cabins: FlightDetailCabin[];
  airline: {
    id: string;
    name: string;
    code: string;
    logoUrl?: string;
    isActive: boolean;
  };
  departure: { local: string; timeZone: string };
  arrival: { local: string; timeZone: string };
  departureAirport: FlightDetailAirport;
  arrivalAirport: FlightDetailAirport;
  cancellationTiers?: FlightCancellationTier[];
  baggagePolicy?: FlightBaggagePolicy | null;
}

const CABIN_ORDER: CabinClass[] = ['economy', 'premium_economy', 'business', 'first'];

const CABIN_LABELS: Record<CabinClass, string> = {
  economy: 'Economy',
  premium_economy: 'Premium Economy',
  business: 'Business',
  first: 'First',
};

const STATUS_META: Record<FlightStatus, { label: string; variant: BadgeProps['variant'] }> = {
  scheduled: { label: 'Scheduled', variant: 'confirmed' },
  departed: { label: 'Departed', variant: 'secondary' },
  cancelled: { label: 'Cancelled', variant: 'destructive' },
};

/** Passenger/session params carried from flight search into the booking wizard. */
export interface FlightBookingParams {
  adults?: string | string[];
  children?: string | string[];
  infants?: string | string[];
  returnTo?: string | string[];
}

const FORWARDED_BOOKING_PARAMS = ['adults', 'children', 'infants', 'returnTo'] as const;

function bookingHref(flightId: string, cabinId: string, params?: FlightBookingParams): string {
  const query = new URLSearchParams({ flightId, cabinId });
  if (params) {
    for (const key of FORWARDED_BOOKING_PARAMS) {
      const raw = params[key];
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (value) query.set(key, value);
    }
  }
  return `/flights/book?${query.toString()}`;
}

function cabinSortIndex(cabinClass: CabinClass): number {
  const index = CABIN_ORDER.indexOf(cabinClass);
  return index === -1 ? CABIN_ORDER.length : index;
}

interface CabinRowProps {
  flightId: string;
  cabin: FlightDetailCabin;
  bookable: boolean;
  bookingParams?: FlightBookingParams;
}

/** FLT-17 / FLT-30: one cabin with fare, allowance, seats left and a CTA link. */
function CabinRow({ flightId, cabin, bookable, bookingParams }: CabinRowProps) {
  const label = CABIN_LABELS[cabin.cabinClass] ?? cabin.cabinClass;
  const capacity = Math.max(cabin.capacity, 1);
  const seatsLeft = Math.max(0, cabin.available);
  const soldOut = seatsLeft === 0;
  const percent = Math.min(100, Math.max(0, Math.round((seatsLeft / capacity) * 100)));
  const canBook = bookable && !soldOut;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg font-semibold text-foreground">{label}</h3>
            {soldOut && <Badge variant="secondary">Sold out</Badge>}
          </div>

          <p className="flex items-center gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <BriefcaseIcon aria-hidden="true" className="size-4 shrink-0" />
            {cabin.freeBags} free {cabin.freeBags === 1 ? 'bag' : 'bags'} · up to{' '}
            <span className="font-mono tabular-nums">{cabin.maxBagKg}</span> kg each
          </p>

          <div className="flex max-w-xs flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">
                {soldOut ? 'No seats remaining' : `${seatsLeft} of ${cabin.capacity} seats remaining`}
              </span>
              <span className="font-mono tabular-nums text-muted-foreground">{percent}%</span>
            </div>
            <Progress value={percent} aria-label={`${label} seats remaining`} />
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end sm:text-right">
          <div className="flex flex-col">
            <span className="font-mono text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
              {formatMoney(cabin.priceMinor, PLATFORM_CURRENCY)}
            </span>
            <span className="text-xs text-muted-foreground">per traveler</span>
          </div>
          {canBook ? (
            <Button asChild>
              <Link
                href={bookingHref(flightId, cabin.id, bookingParams)}
                aria-label={`Select cabin: ${label}`}
              >
                Select cabin
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button type="button" variant="outline" disabled>
              {soldOut ? 'Sold out' : 'Booking closed'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export interface FlightDetailViewProps {
  flight: FlightDetail;
  bookingParams?: FlightBookingParams;
}

/**
 * FLT-17 / FLT-30: server-rendered public flight breakdown — airline, local
 * airport clocks, duration, cabins with prices and seats left, baggage rules,
 * and the airline cancellation tiers. The booking CTA only exists for a
 * `scheduled` flight on an active airline with seats available.
 */
export function FlightDetailView({ flight, bookingParams }: FlightDetailViewProps) {
  const { airline, departureAirport, arrivalAirport } = flight;
  const status = STATUS_META[flight.status] ?? STATUS_META.scheduled;
  const isScheduled = flight.status === 'scheduled';
  const bookable = isScheduled && airline.isActive;
  const cabins = [...flight.cabins].sort(
    (a, b) => cabinSortIndex(a.cabinClass) - cabinSortIndex(b.cabinClass),
  );
  const tiers = [...(flight.cancellationTiers ?? [])].sort(
    (a, b) => b.daysBefore - a.daysBefore,
  );
  const baggagePolicy = flight.baggagePolicy ?? null;

  return (
    <article className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:gap-8 lg:px-8 lg:py-10">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/flights">Flights</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="font-mono">{flight.flightNumber}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium text-muted-foreground">
              {airline.code} · {flight.flightNumber}
            </span>
            <Badge variant={status.variant}>{status.label}</Badge>
            {!airline.isActive && <Badge variant="outline">Airline inactive</Badge>}
          </div>
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
            {airline.name}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="font-mono text-base font-semibold text-foreground">
                {departureAirport.id}
              </span>
              <ArrowRightIcon aria-hidden="true" className="size-3.5" />
              <span className="font-mono text-base font-semibold text-foreground">
                {arrivalAirport.id}
              </span>
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="break-words">
              {departureAirport.name} to {arrivalAirport.name}
            </span>
          </p>
        </div>
        <Button asChild variant="outline" className="shrink-0 self-start">
          <Link href="/flights">Back to flight search</Link>
        </Button>
      </header>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="flex flex-col gap-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Route timeline</CardTitle>
              <CardDescription>
                {'Departure and arrival in each airport\'s local time.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FlightTimelineMeta
                departureAirportId={departureAirport.id}
                arrivalAirportId={arrivalAirport.id}
                departureUtc={flight.departureUtc}
                arrivalUtc={flight.arrivalUtc}
                departureTimeZone={departureAirport.timeZone}
                arrivalTimeZone={arrivalAirport.timeZone}
                durationMin={flight.durationMin}
              />
            </CardContent>
          </Card>

          <section aria-labelledby="cabins-heading" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <h2
                  id="cabins-heading"
                  className="font-display text-2xl font-semibold tracking-tight text-foreground"
                >
                  Cabins
                </h2>
                <p className="text-sm text-muted-foreground">
                  Fares are per traveler, in {PLATFORM_CURRENCY}. Each cabin includes its own baggage allowance.
                </p>
              </div>
              {!isScheduled && <Badge variant="secondary">Booking closed</Badge>}
            </div>

            {cabins.length === 0 ? (
              <EmptyState
                title="No cabins published yet"
                description="This flight does not have cabin categories available for booking. Check another flight on the same route."
                actionLabel="Search flights"
                actionHref="/flights"
              />
            ) : (
              <div className="flex flex-col gap-3">
                {cabins.map((cabin) => (
                  <CabinRow
                    key={cabin.id}
                    flightId={flight.id}
                    cabin={cabin}
                    bookable={bookable}
                    bookingParams={bookingParams}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-6 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Baggage &amp; extras</CardTitle>
              <CardDescription>{airline.name} baggage rules on this flight.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-muted-foreground">
                  Cabin allowance
                </span>
                <p className="text-sm leading-relaxed text-foreground">
                  Each cabin sets its own allowance.
                </p>
              </div>
              <Separator />
              {baggagePolicy ? (
                <>
                  <dl className="flex flex-col gap-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="flex items-center gap-1.5 text-muted-foreground">
                        <BriefcaseIcon aria-hidden="true" className="size-4" />
                        Extra bag
                      </dt>
                      <dd className="text-right font-mono font-semibold tabular-nums text-foreground">
                        {formatMoney(baggagePolicy.extraBagPriceMinor, PLATFORM_CURRENCY)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-muted-foreground">Maximum extra bags</dt>
                      <dd className="text-right font-mono tabular-nums text-foreground">
                        {baggagePolicy.maxExtraBags}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-muted-foreground">Default bag weight limit</dt>
                      <dd className="text-right font-mono tabular-nums text-foreground">
                        {baggagePolicy.maxBagKg} kg
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Extra bags follow the weight limit of the cabin you book.
                  </p>
                </>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  This airline has not published its baggage policy yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle as="h2">Cancellation policy</CardTitle>
              <CardDescription>Refund share by days before departure.</CardDescription>
            </CardHeader>
            <CardContent>
              {tiers.length === 0 ? (
                <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                  <ShieldCheckIcon
                    aria-hidden="true"

                    className="mt-0.5 size-4 shrink-0"
                  />
                  This airline has not published cancellation tiers yet.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-border">
                  {tiers.map((tier) => (
                    <li
                      key={tier.daysBefore}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <span className="text-sm leading-relaxed text-muted-foreground">
                        {tier.daysBefore === 0
                          ? 'Any time before departure'
                          : `${tier.daysBefore}+ days before departure`}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 font-mono text-sm font-semibold tabular-nums',
                          tier.refundPercent === 100
                            ? 'text-status-confirmed'
                            : tier.refundPercent === 0
                              ? 'text-muted-foreground'
                              : 'text-foreground',
                        )}
                      >
                        {tier.refundPercent}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border bg-surface-subtle/40 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <CurrencyCircleDollarIcon aria-hidden="true" className="size-4" />
              Fare rules
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Fares are in {PLATFORM_CURRENCY}. Seat holds last ten minutes while you enter traveler details.
              Refunds follow the tier for your cancellation date.
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <LockIcon aria-hidden="true" className="size-3.5" />
              Prices never change for confirmed bookings.
            </p>
          </div>
        </aside>
      </div>
    </article>
  );
}
