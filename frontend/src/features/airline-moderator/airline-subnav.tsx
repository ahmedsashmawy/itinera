'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Plane as AirplaneTiltIcon, Building2 as BuildingsIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const AIRLINE_LINKS = [
  { href: '/moderator/airline', label: 'Profile & policies', icon: BuildingsIcon, exact: true },
  { href: '/moderator/airline/flights', label: 'Flights & bookings', icon: AirplaneTiltIcon },
];

/** FLT-01 / FLT-03 / FLT-29: responsive airline workspace navigation. */
export function AirlineSubnav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Airline workspace"
      className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
    >
      <ul className="flex min-w-max items-center gap-1.5 sm:min-w-0 sm:flex-wrap">
        {AIRLINE_LINKS.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname?.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
                )}
              >
                <Icon
                  aria-hidden="true"
                  fill={active ? "currentColor" : "none"}
                  className="size-4 shrink-0"
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
