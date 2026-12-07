import Link from 'next/link';
import { ArrowUpRightIcon, CalendarIcon, CoinsIcon, ShieldCheckIcon } from 'lucide-react';
import { publicIsrFetchAll } from '@/lib/api/server';
import type { AirportRow, CityRow, CountryRow } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { QuickSearchBar } from '@/features/home/quick-search-bar';

export const revalidate = 60;

const CORRIDORS = [
  { code: 'CAI → LHR', route: 'Cairo to London', zone: 'EET · GMT', href: '/flights?departureAirportId=CAI&arrivalAirportId=LHR' },
  { code: 'CAI → JFK', route: 'Cairo to New York', zone: 'EET · EST', href: '/flights?departureAirportId=CAI&arrivalAirportId=JFK' },
  { code: 'LHR → HND', route: 'London to Tokyo', zone: 'GMT · JST', href: '/flights?departureAirportId=LHR&arrivalAirportId=HND' },
  { code: 'CDG → DXB', route: 'Paris to Dubai', zone: 'CET · GST', href: '/flights?departureAirportId=CDG&arrivalAirportId=DXB' },
];

function offsetIsoDate(daysAhead: number): string {
  const date = new Date(Date.now() + daysAhead * 86_400_000);
  return date.toISOString().slice(0, 10);
}

export default async function HomePage() {
  const [countries, cities, airports] = await Promise.all([
    publicIsrFetchAll<CountryRow>('/api/reference/countries'),
    publicIsrFetchAll<CityRow>('/api/reference/cities'),
    publicIsrFetchAll<AirportRow>('/api/airports'),
  ]);
  const defaultDepartureDate = offsetIsoDate(14);
  const defaultCheckIn = offsetIsoDate(14);
  const defaultCheckOut = offsetIsoDate(18);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <section className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <h1 className="font-display text-4xl font-semibold leading-[1.06] text-foreground sm:text-5xl lg:text-[3.5rem]">
            Plan every leg, hold real inventory, and travel on your own schedule.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Meridian brings scheduled flights in airport local time, boutique hotel stays,
            Stripe-verified bookings, and day-by-day multi-currency itineraries into one connected
            workspace.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg">
              <Link href="/itineraries/new">Start an itinerary</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/blog">Read traveler field notes</Link>
            </Button>
          </div>
        </div>

        <aside className="rounded-2xl border border-border bg-card p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 pb-4">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Direct Route Board
            </h2>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Airport Local Clocks
            </span>
          </div>
          <Separator />
          <ul className="divide-y divide-border">
            {CORRIDORS.map((corridor) => (
              <li key={corridor.code}>
                <Link
                  href={corridor.href}
                  className="group flex items-center justify-between gap-3 py-3.5 transition-colors hover:text-primary"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono text-sm font-medium text-foreground group-hover:text-primary">
                      {corridor.code}
                    </span>
                    <span className="text-xs text-muted-foreground">{corridor.route}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{corridor.zone}</span>
                    <ArrowUpRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      <section aria-label="Search flights, hotels, and public itineraries">
        <QuickSearchBar
          airports={airports}
          cities={cities}
          countries={countries}
          defaultDepartureDate={defaultDepartureDate}
          defaultCheckIn={defaultCheckIn}
          defaultCheckOut={defaultCheckOut}
        />
      </section>

      <section className="grid gap-10 border-t border-border pt-10 lg:grid-cols-12">
        <div className="flex flex-col divide-y divide-border lg:col-span-7">
          <div className="flex items-start gap-4 py-5 first:pt-0">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-primary">
              <ShieldCheckIcon className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Transactional seat & room holds
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Flight cabins and hotel room-nights lock atomically for ten minutes while you enter
                passenger details and review provider cancellation tiers before Stripe payment.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 py-5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-primary">
              <CalendarIcon className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Recalculated days & city chapters
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Reorder itinerary days with automatic date derivation, consecutive same-city grouping,
                linked confirmed bookings, and downloadable trip PDFs.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 py-5 last:pb-0">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-primary">
              <CoinsIcon className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Currency-aware budgeting
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Every booking settles cleanly in platform USD minor units while itinerary budgets convert
                live into your preferred currency, honoring zero-decimal JPY precision.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 rounded-2xl bg-primary p-7 text-primary-foreground lg:col-span-5">
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-2xl font-semibold leading-snug">
              Clone tested routes from fellow travelers or publish your own story.
            </h2>
            <p className="text-sm leading-relaxed text-primary-foreground/85">
              Browse public itineraries with attribution, check verified stay reviews, and follow
              tagged destination journals written by the community.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="accent">
              <Link href="/itineraries/explore">Explore public trips</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-primary-foreground/25 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link href="/register">Join Meridian</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
