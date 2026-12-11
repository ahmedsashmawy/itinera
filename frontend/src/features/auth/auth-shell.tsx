import type { ReactNode } from 'react';
import {
  AirplaneTiltIcon,
  BookOpenIcon,
  MapTrifoldIcon,
} from '@phosphor-icons/react/dist/ssr';
import { ItineraLogo } from '@/components/shared/itinera-logo';

const UNLOCKS = [
  {
    icon: AirplaneTiltIcon,
    title: 'Flights & stays',
    body: 'Search, hold and book flights and hotel rooms from one traveler profile.',
  },
  {
    icon: MapTrifoldIcon,
    title: 'Itineraries',
    body: 'Shape day-by-day plans and budgets for every trip you take.',
  },
  {
    icon: BookOpenIcon,
    title: 'Traveler stories',
    body: 'Publish the stories behind your routes, and read the ones that inspire the next.',
  },
] as const;

/**
 * Shared frame for the account pages: the form card centred on the calm canvas,
 * paired with a navy panel (lg and up) that says what an Itinera account unlocks.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] w-full max-w-5xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex w-full flex-col items-center gap-10 lg:flex-row lg:items-stretch">
        <aside className="relative hidden w-[42%] shrink-0 overflow-hidden rounded-2xl bg-hero text-hero-foreground lg:flex lg:flex-col lg:justify-between">
          <div className="flex flex-col gap-8 p-10">
            <ItineraLogo tone="hero" animated className="h-7 w-auto" />
            <div className="flex flex-col gap-3">
              <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight">
                One account for the whole trip
              </h2>
              <p className="text-sm leading-relaxed text-hero-muted">
                Keep every flight, stay, plan and story together in one Itinera workspace.
              </p>
            </div>
            <ul className="flex flex-col gap-5">
              {UNLOCKS.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-hero-deep text-route-on-hero">
                    <Icon aria-hidden="true" weight="duotone" className="size-5" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold">{title}</span>
                    <span className="text-sm leading-relaxed text-hero-muted">{body}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="p-10 pt-0 text-xs leading-relaxed text-hero-muted">
            Free to join. Browse flights, stays and stories before you ever book.
          </p>
        </aside>

        <div className="flex w-full max-w-md flex-1 flex-col justify-center">{children}</div>
      </div>
    </div>
  );
}
