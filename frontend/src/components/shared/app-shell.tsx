'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BellIcon,
  BookOpenIcon,
  BriefcaseIcon,
  CompassIcon,
  HeartIcon,
  LogOutIcon,
  MenuIcon,
  PlaneIcon,
  ShieldIcon,
  UserIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth/auth-context';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

const PUBLIC_NAV = [
  { href: '/flights', label: 'Flights' },
  { href: '/hotels', label: 'Hotels' },
  { href: '/itineraries/explore', label: 'Itineraries' },
  { href: '/blog', label: 'Stories' },
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function MeridianMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-primary"
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 2.5V21.5M2.5 12H21.5" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
      <path d="M15.6 8.4L13.1 13.1L8.4 15.6L10.9 10.9L15.6 8.4Z" fill="var(--accent)" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, isLoading } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const roleWorkspace = React.useMemo(() => {
    if (!user) return null;
    if (user.role === 'admin') return { href: '/admin', label: 'Admin Console' };
    if (user.role === 'moderator' && user.providerType === 'airline') {
      return { href: '/moderator/airline', label: 'Airline Desk' };
    }
    if (user.role === 'moderator' && user.providerType === 'hotel') {
      return { href: '/moderator/hotel', label: 'Hotel Desk' };
    }
    return null;
  }, [user]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname?.startsWith(href);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-card/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 md:gap-6">
            <div className="flex items-center gap-2 md:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Open menu">
                    <MenuIcon />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left">
                  <SheetHeader>
                    <SheetTitle>Meridian Navigation</SheetTitle>
                    <SheetDescription>Flights, hotels, itineraries, and stories</SheetDescription>
                  </SheetHeader>
                  <nav aria-label="Mobile navigation" className="flex flex-col gap-1 pt-4">
                    {PUBLIC_NAV.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          'rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                          isActive(item.href)
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground hover:bg-surface-subtle',
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                    {user && (
                      <>
                        <div className="my-2 h-px bg-border" />
                        <Link
                          href="/bookings"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-subtle"
                        >
                          My Bookings
                        </Link>
                        <Link
                          href="/itineraries"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-subtle"
                        >
                          My Itineraries
                        </Link>
                        <Link
                          href="/blog/mine"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-subtle"
                        >
                          My Stories
                        </Link>
                        <Link
                          href="/favourites"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-subtle"
                        >
                          Favourites
                        </Link>
                        <Link
                          href="/notifications"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-subtle"
                        >
                          Notifications
                        </Link>
                        <Link
                          href="/profile"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-subtle"
                        >
                          Profile &amp; Currency
                        </Link>
                        {roleWorkspace && (
                          <Link
                            href={roleWorkspace.href}
                            onClick={() => setMobileOpen(false)}
                            className="rounded-lg px-3 py-2.5 text-sm font-semibold text-accent hover:bg-surface-subtle"
                          >
                            {roleWorkspace.label}
                          </Link>
                        )}
                      </>
                    )}
                  </nav>
                </SheetContent>
              </Sheet>
            </div>

            <Link href="/" className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-ring rounded-md">
              <MeridianMark />
              <span className="font-display text-xl font-semibold tracking-tight text-foreground">
                Meridian
              </span>
            </Link>

            <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
              {PUBLIC_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive(item.href)
                      ? 'bg-surface-subtle text-foreground'
                      : 'text-muted-foreground hover:bg-surface-subtle/60 hover:text-foreground',
                  )}
                >
                  {item.label}
                </Link>
              ))}
              {roleWorkspace && (
                <Link
                  href={roleWorkspace.href}
                  className={cn(
                    'ml-1 inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive(roleWorkspace.href)
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-primary hover:bg-surface-subtle',
                  )}
                >
                  <ShieldIcon className="size-3.5" />
                  {roleWorkspace.label}
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Button asChild variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="Notifications">
                  <Link href="/notifications">
                    <BellIcon />
                  </Link>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      aria-label={`Account menu for ${user.name}`}
                      className="flex h-10 items-center gap-2 rounded-full pl-1.5 pr-3"
                    >
                      <Avatar className="size-7">
                        <AvatarFallback>{initialsOf(user.name)}</AvatarFallback>
                      </Avatar>
                      <span className="hidden max-w-[120px] truncate text-sm font-medium sm:inline">
                        {user.name}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
                      <span className="truncate font-semibold text-foreground">{user.name}</span>
                      <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem asChild>
                        <Link href="/bookings">
                          <PlaneIcon className="size-4" />
                          <span>My Bookings</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/itineraries">
                          <CompassIcon className="size-4" />
                          <span>My Itineraries</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/blog/mine">
                          <BookOpenIcon className="size-4" />
                          <span>My Stories</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/favourites">
                          <HeartIcon className="size-4" />
                          <span>Favourites</span>
                        </Link>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                    {roleWorkspace && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem asChild>
                            <Link href={roleWorkspace.href}>
                              <BriefcaseIcon className="size-4" />
                              <span>{roleWorkspace.label}</span>
                            </Link>
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem asChild>
                        <Link href="/profile">
                          <UserIcon className="size-4" />
                          <span>Profile & Currency</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          void logout();
                        }}
                        className="text-destructive focus:text-destructive"
                      >
                        <LogOutIcon className="size-4" />
                        <span>Sign out</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {!isLoading && (
                  <>
                    <Button asChild variant="ghost" size="sm">
                      <Link href="/login">Sign in</Link>
                    </Button>
                    <Button asChild variant="accent" size="sm">
                      <Link href="/register">Create account</Link>
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">{children}</main>

      <footer className="border-t border-border bg-surface-subtle/70 py-10 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <MeridianMark />
            <span className="font-display font-semibold text-foreground">Meridian</span>
            <span className="text-xs font-medium tracking-wide text-muted-foreground">
              USD Settlement · Airport Local Clocks
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <Link href="/flights" className="hover:text-foreground">
              Search Flights
            </Link>
            <Link href="/hotels" className="hover:text-foreground">
              Find Hotels
            </Link>
            <Link href="/itineraries/explore" className="hover:text-foreground">
              Explore Itineraries
            </Link>
            <Link href="/blog" className="hover:text-foreground">
              Community Stories
            </Link>
            <Link href="/profile" className="hover:text-foreground">
              Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
