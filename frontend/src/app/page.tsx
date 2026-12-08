import Link from 'next/link';
import {
  ArrowRightIcon,
  CalendarBlankIcon,
  CurrencyCircleDollarIcon,
  ShieldCheckIcon,
} from '@phosphor-icons/react/dist/ssr';
import { publicIsrFetchAll } from '@/lib/api/server';
import type { AirportRow, CityRow, CountryRow } from '@/lib/api/types';
import { Button } from '@/components/ui/button';
import { CartographicHero } from '@/features/home/cartographic-hero';
import { HomeAccountCta } from '@/features/home/home-account-cta';
import { QuickSearchBar } from '@/features/home/quick-search-bar';

export const revalidate = 60;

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
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:gap-9 sm:px-6 sm:py-8 lg:gap-10 lg:px-8 lg:py-10">
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="flex flex-col gap-5 lg:col-span-6">
          <h1 className="font-display text-4xl font-semibold leading-[1.06] text-foreground sm:text-5xl lg:text-[3.35rem]">
            Plan every leg, hold seats and rooms, and travel on your own schedule.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Meridian brings scheduled flights in airport local time, boutique hotel stays,
            transparent fare rules, and day-by-day multi-currency itineraries into one connected
            workspace.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
            <Button asChild variant="outline" size="lg">
              <Link href="/itineraries/new">Start an itinerary</Link>
            </Button>
            <Link
              href="/blog"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span>Read travel stories</span>
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <CartographicHero />
        </div>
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
              <ShieldCheckIcon aria-hidden="true" weight="duotone" className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Ten-minute seat &amp; room holds
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Lock cabin seats and hotel room-nights for ten full minutes while you enter
                passenger details and review provider cancellation terms before checkout.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 py-5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-primary">
              <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Connected multi-city chapters
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Reorder itinerary days freely with automatic date updates, consecutive city
                groupings, linked confirmed bookings, and printable trip summaries.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 py-5 last:pb-0">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-primary">
              <CurrencyCircleDollarIcon aria-hidden="true" weight="duotone" className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Live multi-currency trip budgets
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Settle flights and hotels clearly at checkout while tracking day-by-day itinerary
                costs converted live into your preferred display currency.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 rounded-2xl bg-primary p-7 text-primary-foreground lg:col-span-5">
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-2xl font-semibold leading-snug">
              Build public itineraries with attribution or publish destination stories.
            </h2>
            <p className="text-sm leading-relaxed text-primary-foreground/85">
              Clone shared day-by-day plans, attach verified stay reviews, and organize tagged
              destination stories in one workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="accent">
              <Link href="/itineraries/explore">Explore itineraries</Link>
            </Button>
            <HomeAccountCta />
          </div>
        </div>
      </section>
    </div>
  );
}
