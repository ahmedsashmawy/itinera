'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2 as BuildingsIcon,
  Flag as FlagIcon,
  House as HouseIcon,
  List as ListIcon,
  Ticket as TicketIcon,
  UserPlus as UserPlusIcon,
  Users as UsersIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ADMIN_LINKS = [
  { href: '/admin', label: 'Overview', icon: HouseIcon, exact: true },
  { href: '/admin/accounts', label: 'Accounts', icon: UsersIcon },
  { href: '/admin/moderators', label: 'Moderators', icon: UserPlusIcon },
  { href: '/admin/providers', label: 'Providers', icon: BuildingsIcon },
  { href: '/admin/bookings', label: 'Bookings', icon: TicketIcon },
  { href: '/admin/reports', label: 'Reports', icon: FlagIcon },
  { href: '/admin/audit-logs', label: 'Audit log', icon: ListIcon },
];

/** ACC-13..17 / GEN-07: responsive admin workspace navigation. */
export function AdminSubnav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin workspace"
      className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
    >
      <ul className="flex min-w-max items-center gap-1.5 sm:min-w-0 sm:flex-wrap">
        {ADMIN_LINKS.map(({ href, label, icon: Icon, exact }) => {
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
                <Icon aria-hidden="true" fill={active ? "currentColor" : "none"} className="size-4 shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
