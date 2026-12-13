import Link from 'next/link';
import Image from 'next/image';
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

/**
 * Full-bleed navy hero: curved horizon and a dashed route arc drawn with
 * semantic tokens so both themes keep the intended palette.
 */
function HeroArtwork() {
  return (
    <>
      <svg
        viewBox="0 0 1200 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
      >
        <path d="M0 250 Q300 215 640 238 T1200 222 V300 H0Z" fill="var(--hero-deep)" />
        <path
          d="M720 190 Q900 40 1110 96"
          fill="none"
          stroke="var(--route-on-hero)"
          strokeWidth="2"
          strokeDasharray="6 8"
        />
        <circle cx="720" cy="190" r="5" fill="var(--route-on-hero)" />
        <circle
          cx="1110"
          cy="96"
          r="6"
          fill="none"
          stroke="var(--route-on-hero)"
          strokeWidth="2"
        />
      </svg>
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full md:hidden"
      >
        <path d="M0 262 Q120 240 220 254 T400 246 V300 H0Z" fill="var(--hero-deep)" />
        <path
          d="M250 70 Q330 20 384 60"
          fill="none"
          stroke="var(--route-on-hero)"
          strokeWidth="2"
          strokeDasharray="5 7"
        />
        <circle cx="250" cy="70" r="4" fill="var(--route-on-hero)" />
      </svg>
    </>
  );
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
    <div className="flex w-full flex-col">
      <section
        aria-labelledby="hero-title"
        className="bg-hero text-hero-foreground relative overflow-hidden"
      >
        <HeroArtwork />
        <div className="relative mx-auto w-full max-w-[1200px] px-4 pt-10 pb-24 sm:px-6 sm:pt-14 sm:pb-28 lg:px-8">
          <h1
            id="hero-title"
            className="font-display max-w-[16ch] text-[clamp(2.5rem,5vw,3.75rem)] font-semibold leading-[1.05] tracking-[-0.02em]"
          >
            Your whole trip, one itinerary
          </h1>
          <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-hero-muted sm:mt-5 sm:text-lg">
            Book flights and stays, then plan and budget each day in the same place.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1 sm:mt-8">
            <Link
              href="/itineraries/new"
              className="inline-flex min-h-11 items-center text-sm font-medium text-hero-foreground underline decoration-hero-foreground/50 underline-offset-4 transition-colors hover:decoration-hero-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-foreground"
            >
              Start an itinerary
            </Link>
            <Link
              href="/blog"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-hero-foreground underline decoration-hero-foreground/50 underline-offset-4 transition-colors hover:decoration-hero-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-foreground"
            >
              <span>Read travel stories</span>
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <section
          aria-label="Search flights, hotels, and public itineraries"
          className="relative z-10 -mt-14 sm:-mt-16"
        >
          <QuickSearchBar
            airports={airports}
            cities={cities}
            countries={countries}
            defaultDepartureDate={defaultDepartureDate}
            defaultCheckIn={defaultCheckIn}
            defaultCheckOut={defaultCheckOut}
          />
        </section>

        <section aria-labelledby="where-next-title" className="mt-12">
          <h2
            id="where-next-title"
            className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl"
          >
            Where to next
          </h2>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <Link
              href="/itineraries/explore"
              className="hover-lift group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-hero">
                <Image
                  src="/images/destinations/Kyoto.jpg"
                  alt="Kyoto temple in spring"
                  fill
                  priority
                  sizes="(max-width: 767px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Kyoto in spring
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  A seven-day rail loop through temples, gardens and the old capital.
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                  7-day itinerary
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-4 transition-transform duration-150 [transition-timing-function:var(--ease-out)] group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                  />
                </span>
              </div>
            </Link>

            <Link
              href="/flights"
              className="hover-lift group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-surface-subtle">
                <Image
                  src="/images/destinations/Doha.jpg"
                  alt="Doha skyline at dusk"
                  fill
                  sizes="(max-width: 767px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Doha stopover
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Turn a long layover into two nights on the Corniche.
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                  Find flights
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-4 transition-transform duration-150 [transition-timing-function:var(--ease-out)] group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                  />
                </span>
              </div>
            </Link>

            <Link
              href="/blog"
              className="hover-lift group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-hero">
                <Image
                  src="/images/destinations/Singapore.jpg"
                  alt="Singapore hawker centre"
                  fill
                  sizes="(max-width: 767px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Singapore food trail
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Hawker centres, night markets and one very good breakfast.
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                  Read the story
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-4 transition-transform duration-150 [transition-timing-function:var(--ease-out)] group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                  />
                </span>
              </div>
            </Link>
          </div>
        </section>

        <section aria-labelledby="workspace-title" className="mt-16 lg:mt-20">
          <div className="flex max-w-2xl flex-col gap-2">
            <h2
              id="workspace-title"
              className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl"
            >
              The whole trip, in one workspace
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              Hold seats and rooms while you decide, then keep every confirmed booking and daily
              cost in the same plan.
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="grid min-w-0 lg:col-span-7 lg:[&>aside]:flex lg:[&>aside]:flex-col lg:[&>aside>div:last-child]:mt-auto">
              <CartographicHero />
            </div>

            <div className="flex flex-col gap-6 lg:col-span-5">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
                <ul className="flex flex-col divide-y divide-border">
                  {TRIP_PILLARS.map((pillar) => (
                    <SnapIconHoverContainer
                      key={pillar.iconName}
                      as="li"
                      iconName={pillar.iconName}
                      className="flex items-start gap-4 py-5 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-col gap-1">
                        <h3 className="font-display text-lg font-semibold text-foreground">
                          {pillar.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {pillar.body}
                        </p>
                      </div>
                    </SnapIconHoverContainer>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-5 rounded-2xl bg-primary p-6 text-primary-foreground sm:p-7">
                <div className="flex flex-col gap-2">
                  <h3 className="font-display text-xl font-semibold leading-snug tracking-[-0.02em] sm:text-2xl">
                    Build public itineraries with attribution or publish destination stories.
                  </h3>
                  <p className="text-sm leading-relaxed text-primary-foreground/85">
                    Clone shared day-by-day plans, attach verified stay reviews, and organize
                    tagged destination stories in one workspace.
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
          </div>
        </section>
      </div>
    </div>
  );
}
