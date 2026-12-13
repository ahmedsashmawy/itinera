'use client';

import * as React from 'react';
import Link from 'next/link';
import { NavigationMenu } from 'radix-ui';
import {
  AirplaneTiltIcon,
  ArrowRightIcon,
  BedIcon,
  BookOpenTextIcon,
  CaretDownIcon,
  CompassIcon,
  HeartIcon,
  MapTrifoldIcon,
  NotePencilIcon,
  PlusCircleIcon,
  ReceiptIcon,
  type Icon,
} from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

type NavLink = { href: string; title: string; description: string; icon: Icon };
type NavSection = {
  id: string;
  label: string;
  /** Path prefixes that make this section current. */
  match: string[];
  links: NavLink[];
  feature: { title: string; body: string; href: string; cta: string };
};

/** Every link targets a real route; descriptions state what the page does. */
export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'flights',
    label: 'Flights',
    match: ['/flights'],
    links: [
      {
        href: '/flights',
        title: 'Search flights',
        description: 'Times in each airport’s local zone, baggage and cancellation rules shown before you book.',
        icon: AirplaneTiltIcon,
      },
      {
        href: '/bookings',
        title: 'Manage bookings',
        description: 'Pay a held seat, change a flight, download e-tickets or cancel.',
        icon: ReceiptIcon,
      },
    ],
    feature: {
      title: 'Fly into a plan, not a confirmation email',
      body: 'Attach a booked flight to a day-by-day itinerary and its cost lands in the trip budget.',
      href: '/itineraries/new',
      cta: 'Start an itinerary',
    },
  },
  {
    id: 'hotels',
    label: 'Hotels',
    match: ['/hotels', '/favourites'],
    links: [
      {
        href: '/hotels',
        title: 'Find a stay',
        description: 'Filter by city, dates, guests, price and rating; see live room availability.',
        icon: BedIcon,
      },
      {
        href: '/favourites',
        title: 'Saved hotels',
        description: 'The stays you marked to compare later.',
        icon: HeartIcon,
      },
      {
        href: '/bookings',
        title: 'Your reservations',
        description: 'Held, confirmed and past stays with their cancellation tiers.',
        icon: ReceiptIcon,
      },
    ],
    feature: {
      title: 'Nights and days in one view',
      body: 'Booked stays appear on the matching days of your itinerary, next to flights and activities.',
      href: '/itineraries',
      cta: 'Open my itineraries',
    },
  },
  {
    id: 'itineraries',
    label: 'Itineraries',
    match: ['/itineraries'],
    links: [
      {
        href: '/itineraries/explore',
        title: 'Explore trips',
        description: 'Public itineraries from other travellers. Clone one and make it yours.',
        icon: CompassIcon,
      },
      {
        href: '/itineraries',
        title: 'My itineraries',
        description: 'Day-by-day plans with activities, transport and a multi-currency budget.',
        icon: MapTrifoldIcon,
      },
      {
        href: '/itineraries/new',
        title: 'New itinerary',
        description: 'Name the trip, pick dates and a budget currency, then add days.',
        icon: PlusCircleIcon,
      },
    ],
    feature: {
      title: 'Budget in any currency',
      body: 'Costs convert to your display currency at live rates, so the trip total is always current.',
      href: '/itineraries/explore',
      cta: 'See public trips',
    },
  },
  {
    id: 'stories',
    label: 'Stories',
    match: ['/blog', '/tags', '/authors'],
    links: [
      {
        href: '/blog',
        title: 'Read stories',
        description: 'Travel notes and guides from the community, searchable by tag.',
        icon: BookOpenTextIcon,
      },
      {
        href: '/blog/new',
        title: 'Write a story',
        description: 'Share a trip report with photos and tags.',
        icon: NotePencilIcon,
      },
      {
        href: '/blog/mine',
        title: 'My stories',
        description: 'Drafts and published posts, with likes and comments.',
        icon: BookOpenTextIcon,
      },
    ],
    feature: {
      title: 'From story to plan',
      body: 'Read how someone did a city, then clone their public itinerary in one step.',
      href: '/itineraries/explore',
      cta: 'Explore itineraries',
    },
  },
];

export function isSectionActive(section: NavSection, pathname: string | null): boolean {
  if (!pathname) return false;
  return section.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Desktop primary navigation: one mega-menu per section. Radix handles hover
 * intent, `aria-expanded`, Escape and focus return; the panel renders in a
 * shared full-width viewport under the header.
 */
export function SiteNav({ pathname }: { pathname: string | null }) {
  return (
    <NavigationMenu.Root delayDuration={150} skipDelayDuration={250} className="hidden lg:block" aria-label="Main">
      <NavigationMenu.List className="flex items-center gap-1">
        {NAV_SECTIONS.map((section) => {
          const active = isSectionActive(section, pathname);
          return (
            <NavigationMenu.Item key={section.id} value={section.id}>
              <NavigationMenu.Trigger
                className={cn(
                  'group/trigger relative inline-flex h-10 items-center gap-1 rounded-md px-3 text-[0.9375rem] font-medium outline-none transition-colors duration-150',
                  'hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-surface-subtle',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground data-[state=open]:text-foreground',
                )}
              >
                {section.label}
                <CaretDownIcon
                  aria-hidden="true"
                  weight="bold"
                  className="size-3 transition-transform duration-200 [transition-timing-function:var(--ease-out)] group-data-[state=open]/trigger:rotate-180 motion-reduce:transition-none"
                />
                {active ? (
                  <span aria-hidden="true" className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-route" />
                ) : null}
                {active ? <span className="sr-only"> (current section)</span> : null}
              </NavigationMenu.Trigger>
              <NavigationMenu.Content className="w-full">
                <MegaPanel section={section} />
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          );
        })}
      </NavigationMenu.List>
      <div className="absolute inset-x-0 top-full flex justify-center">
        <NavigationMenu.Viewport
          className={cn(
            'relative w-full origin-top overflow-hidden border-b border-border bg-card shadow-[var(--shadow-dock)]',
            'h-[var(--radix-navigation-menu-viewport-height)] transition-[height] duration-200 [transition-timing-function:var(--ease-out)]',
            'data-[state=open]:[animation:itinera-fade-in_160ms_var(--ease-out)] data-[state=closed]:[animation:itinera-fade-out_120ms_var(--ease-out)] motion-reduce:transition-none',
          )}
        />
      </div>
    </NavigationMenu.Root>
  );
}

function MegaPanel({ section }: { section: NavSection }) {
  return (
    <div className="mx-auto grid max-w-[1200px] grid-cols-[1fr_1fr_1fr_minmax(0,18rem)] gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <ul
        className="col-span-3 grid gap-2"
        style={{ gridTemplateColumns: `repeat(${section.links.length}, minmax(0, 1fr))` }}
      >
        {section.links.map((link) => (
          <li key={`${link.href}-${link.title}`}>
            <NavigationMenu.Link asChild>
              <Link
                href={link.href}
                className="group/link flex h-full gap-3 rounded-xl p-3 outline-none transition-colors duration-150 hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-primary transition-colors duration-150 group-hover/link:bg-card"
                >
                  <link.icon weight="duotone" className="size-5" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium text-foreground">{link.title}</span>
                  <span className="text-sm leading-5 text-muted-foreground">{link.description}</span>
                </span>
              </Link>
            </NavigationMenu.Link>
          </li>
        ))}
      </ul>
      <NavigationMenu.Link asChild>
        <Link
          href={section.feature.href}
          className="group/feature relative flex flex-col justify-between gap-4 overflow-hidden rounded-xl bg-hero p-5 text-hero-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <RouteMotif />
          <span className="relative flex flex-col gap-1.5">
            <span className="font-display text-lg font-semibold leading-6">{section.feature.title}</span>
            <span className="text-sm leading-5 text-hero-muted">{section.feature.body}</span>
          </span>
          <span className="relative inline-flex items-center gap-1.5 text-sm font-semibold">
            {section.feature.cta}
            <ArrowRightIcon
              aria-hidden="true"
              weight="bold"
              className="size-4 transition-transform duration-150 group-hover/feature:translate-x-0.5 motion-reduce:transition-none"
            />
          </span>
        </Link>
      </NavigationMenu.Link>
    </div>
  );
}

/** The dashed route from the logo, as a quiet corner ornament. */
function RouteMotif() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 160 120"
      className="pointer-events-none absolute -right-6 -top-4 h-28 w-40 text-route-on-hero opacity-60"
      fill="none"
    >
      <path
        d="M12 108 C 30 40, 100 14, 132 30"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="7 9"
      />
      <circle cx="140" cy="34" r="8" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}
