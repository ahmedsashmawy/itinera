import Link from 'next/link';
import { ArrowRightIcon } from '@phosphor-icons/react/dist/ssr';
import { SnapIconHoverContainer } from '@/components/icons/snap-icon-slot';
import type { SnapIconName } from '@/components/icons/snap-icon-slot';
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

const TRIP_PILLARS: ReadonlyArray<{
  iconName: SnapIconName;
  title: string;
  body: string;
}> = [
  {
    iconName: 'shield-check',
    title: 'Ten-minute seat & room holds',
    body: 'Lock cabin seats and hotel room-nights for ten full minutes while you enter passenger details and review provider cancellation terms before checkout.',
  },
  {
    iconName: 'clock',
    title: 'Connected multi-city chapters',
    body: 'Reorder itinerary days freely with automatic date updates, consecutive city groupings, linked confirmed bookings, and printable trip summaries.',
  },
  {
    iconName: 'globe',
    title: 'Live multi-currency trip budgets',
    body: 'Settle flights and hotels clearly at checkout while tracking day-by-day itinerary costs converted live into your preferred display currency.',
  },
];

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
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-4 py-6 sm:gap-12 sm:px-6 sm:py-8 lg:gap-16 lg:px-8 lg:py-12">
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
        <header className="flex flex-col gap-5 lg:col-span-6">
          <h1 className="font-display text-[clamp(2.5rem,5vw,3.75rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground">
            Flights, stays and a day-by-day itinerary, planned in one workspace.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Itinera builds the whole trip: scheduled flights in airport local time, boutique
            stays, transparent fare rules and multi-currency budgets, held together in a single
            connected plan.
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
        </header>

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

      <section className="border-t border-border pt-10 lg:pt-12">
        <div className="mb-8 flex max-w-2xl flex-col gap-2 sm:mb-10">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            The whole trip, in one workspace
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            Hold seats and rooms while you decide, then keep every confirmed booking and daily
            cost in the same plan.
          </p>
        </div>

        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col divide-y divide-border lg:col-span-7">
            {TRIP_PILLARS.map((pillar) => (
              <SnapIconHoverContainer
                key={pillar.iconName}
                iconName={pillar.iconName}
                className="flex items-start gap-4 py-5 first:pt-0 last:pb-0"
              >
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{pillar.body}</p>
                </div>
              </SnapIconHoverContainer>
            ))}
          </div>

          <div className="flex flex-col justify-between gap-6 rounded-2xl bg-primary p-7 text-primary-foreground lg:col-span-5">
            <div className="flex flex-col gap-3">
              <h3 className="font-display text-2xl font-semibold leading-snug tracking-[-0.02em]">
                Build public itineraries with attribution or publish destination stories.
              </h3>
              <p className="text-sm leading-relaxed text-primary-foreground/85">
                Clone shared day-by-day plans, attach verified stay reviews, and organize tagged
                destination stories in one workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                asChild
                className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 focus-visible:outline-primary-foreground"
              >
                <Link href="/itineraries/explore">Explore itineraries</Link>
              </Button>
              <HomeAccountCta />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
