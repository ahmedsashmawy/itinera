'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AirplaneTiltIcon,
  BookOpenIcon,
  BriefcaseIcon,
  MonitorIcon,
  MoonIcon,
  ShieldIcon,
  SignOutIcon,
  SunIcon,
  UserIcon,
} from '@phosphor-icons/react';
import { CompassIcon } from '@/components/icons/compass-icon';
import { HeartIcon } from '@/components/icons/heart-icon';
import { MenuIcon } from '@/components/icons/menu-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth/auth-context';
import { useTheme, type ThemeMode } from '@/lib/theme/theme-context';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RoutePendingIndicator, SlidingPill } from '@/components/shared/motion-primitives';
import { CommandPalette } from '@/components/shared/command-palette';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { NotificationBell } from '@/features/notifications/notification-bell';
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

const MOBILE_ACCOUNT_NAV = [
  { href: '/bookings', label: 'My Bookings' },
  { href: '/itineraries', label: 'My Itineraries' },
  { href: '/blog/mine', label: 'My Stories' },
  { href: '/favourites', label: 'Favourites' },
  { href: '/notifications', label: 'Notifications' },
  { href: '/profile', label: 'Profile & Currency' },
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
      className="size-6 shrink-0 text-primary sm:size-7"
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 2.5V21.5M2.5 12H21.5" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
      <path
        d="M15.6 8.4L13.1 13.1L8.4 15.6L10.9 10.9L15.6 8.4Z"
        fill="var(--accent)"
        className="origin-center transition-transform duration-300 [transition-timing-function:var(--ease-out)] group-hover:rotate-[22deg] motion-reduce:transition-none motion-reduce:group-hover:rotate-0"
      />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, isLoading } = useAuth();
  const { mode, setMode } = useTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const firstMobileLinkRef = React.useRef<HTMLAnchorElement>(null);
  const { ref: menuRef, triggerProps: menuTriggerProps } = useIconTrigger();
  const { ref: itinerariesRef, triggerProps: itinerariesTriggerProps } = useIconTrigger();
  const { ref: favouritesRef, triggerProps: favouritesTriggerProps } = useIconTrigger();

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
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-card/96 pt-[env(safe-area-inset-top,0px)] md:bg-card/92 md:backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-2.5 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-1.5 md:gap-6">
            <div className="flex items-center md:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="relative size-9 min-[375px]:size-10 before:absolute before:-inset-1 before:content-['']"
                    aria-label="Open menu"
                    {...menuTriggerProps}
                  >
                    <MenuIcon
                      ref={menuRef}
                      trigger="manual"
                      size={20}
                      strokeWidth={1.65}
                      aria-hidden="true"
                      className="size-4.5 sm:size-5"
                    />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    firstMobileLinkRef.current?.focus();
                  }}
                >
                  <SheetHeader>
                    <SheetTitle>Meridian Navigation</SheetTitle>
                    <SheetDescription>Flights, hotels, itineraries, and stories</SheetDescription>
                  </SheetHeader>
                  <nav aria-label="Mobile navigation" className="flex flex-col gap-1 pt-4">
                    {PUBLIC_NAV.map((item, index) => (
                      <Link
                        key={item.href}
                        ref={index === 0 ? firstMobileLinkRef : undefined}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        aria-current={isActive(item.href) ? 'page' : undefined}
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
                        {MOBILE_ACCOUNT_NAV.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            aria-current={isActive(item.href) ? 'page' : undefined}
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
                        {roleWorkspace && (
                          <Link
                            href={roleWorkspace.href}
                            onClick={() => setMobileOpen(false)}
                            aria-current={isActive(roleWorkspace.href) ? 'page' : undefined}
                            className={cn(
                              'rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors',
                              isActive(roleWorkspace.href)
                                ? 'bg-primary text-primary-foreground'
                                : 'text-accent hover:bg-surface-subtle',
                            )}
                          >
                            {roleWorkspace.label}
                          </Link>
                        )}
                      </>
                    )}
                    {!user && !isLoading && (
                      <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
                        <Button asChild variant="outline" size="sm">
                          <Link href="/login" onClick={() => setMobileOpen(false)}>
                            Sign in
                          </Link>
                        </Button>
                        <Button asChild variant="accent" size="sm">
                          <Link href="/register" onClick={() => setMobileOpen(false)}>
                            Create account
                          </Link>
                        </Button>
                      </div>
                    )}
                    <div className="mt-auto border-t border-border pt-4">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">Appearance</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'light', label: 'Light', Icon: SunIcon },
                            { id: 'dark', label: 'Dark', Icon: MoonIcon },
                            { id: 'system', label: 'System', Icon: MonitorIcon },
                          ] as Array<{ id: ThemeMode; label: string; Icon: typeof SunIcon }>
                        ).map(({ id, label, Icon }) => {
                          const active = mode === id;
                          return (
                            <Button
                              key={id}
                              type="button"
                              variant={active ? 'default' : 'outline'}
                              size="sm"
                              aria-pressed={active}
                              onClick={() => setMode(id)}
                              className="h-10 gap-1.5 px-2 text-xs"
                            >
                              <Icon aria-hidden="true" weight={active ? 'fill' : 'regular'} className="size-3.5" />
                              {label}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  </nav>
                </SheetContent>
              </Sheet>
            </div>

            <Link href="/" className="group flex shrink-0 items-center gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-ring sm:gap-2.5">
              <MeridianMark />
              <span className="font-display text-base font-semibold tracking-tight text-foreground sm:text-xl">
                Meridian
              </span>
            </Link>

            <nav aria-label="Main navigation" className="isolate hidden items-center gap-1 md:flex">
              {PUBLIC_NAV.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative z-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      active
                        ? 'text-foreground'
                        : 'text-muted-foreground hover:bg-surface-subtle/60 hover:text-foreground',
                    )}
                  >
                    {active ? (
                      <SlidingPill
                        layoutId="main-nav-active-pill"
                        className="bg-surface-subtle shadow-none"
                      />
                    ) : null}
                    {item.label}
                    <RoutePendingIndicator className="pointer-events-none absolute inset-x-2.5 bottom-0.5 h-0.5 w-auto rounded-full bg-accent" />
                  </Link>
                );
              })}
              {roleWorkspace && (
                <Link
                  href={roleWorkspace.href}
                  aria-current={isActive(roleWorkspace.href) ? 'page' : undefined}
                  className={cn(
                    'relative ml-1 inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive(roleWorkspace.href)
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-primary hover:bg-surface-subtle',
                  )}
                >
                  <ShieldIcon aria-hidden="true" weight={isActive(roleWorkspace.href) ? 'fill' : 'duotone'} className="size-3.5" />
                  {roleWorkspace.label}
                  <RoutePendingIndicator className="pointer-events-none absolute inset-x-2.5 bottom-0.5 h-0.5 w-auto rounded-full bg-accent" />
                </Link>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <CommandPalette />
            <ThemeToggle />
            {user ? (
              <>
                <div className="hidden sm:block">
                  <NotificationBell />
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    {/* Named by its content (WCAG 2.5.3): the visible name, then a
                        screen-reader suffix. Below `sm` only the avatar shows, so the
                        name stays in the accessible tree as sr-only text. */}
                    <Button variant="ghost" className="flex h-10 items-center gap-2 rounded-full pl-1.5 pr-3">
                      <Avatar aria-hidden="true" className="size-7">
                        <AvatarFallback>{initialsOf(user.name)}</AvatarFallback>
                      </Avatar>
                      <span className="hidden max-w-[120px] truncate text-sm font-medium sm:inline">
                        {user.name}
                      </span>
                      <span className="sr-only sm:hidden">{user.name}</span>
                      <span className="sr-only"> account menu</span>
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
                          <AirplaneTiltIcon aria-hidden="true" className="size-4" />
                          <span>My Bookings</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/itineraries" {...itinerariesTriggerProps}>
                          <CompassIcon
                            ref={itinerariesRef}
                            trigger="manual"
                            size={16}
                            strokeWidth={1.65}
                            aria-hidden="true"
                            className="size-4"
                          />
                          <span>My Itineraries</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/blog/mine">
                          <BookOpenIcon aria-hidden="true" className="size-4" />
                          <span>My Stories</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/favourites" {...favouritesTriggerProps}>
                          <HeartIcon
                            ref={favouritesRef}
                            trigger="manual"
                            size={16}
                            strokeWidth={1.65}
                            aria-hidden="true"
                            className="size-4"
                          />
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
                              <BriefcaseIcon aria-hidden="true" className="size-4" />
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
                          <UserIcon aria-hidden="true" className="size-4" />
                          <span>Profile & Currency</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          void logout();
                        }}
                        className="text-status-danger focus:text-status-danger"
                      >
                        <SignOutIcon aria-hidden="true" className="size-4" />
                        <span>Sign out</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-1 sm:gap-2">
                {isLoading ? (
                  <Skeleton className="h-8 w-[108px] rounded-md sm:w-[196px]" aria-hidden="true" />
                ) : (
                  <>
                    <Button asChild variant="ghost" size="sm" className="hidden px-2.5 sm:inline-flex sm:px-3">
                      <Link href="/login">Sign in</Link>
                    </Button>
                    <Button
                      asChild
                      variant={isActive('/register') ? 'secondary' : 'outline'}
                      size="sm"
                      className="px-2.5 sm:px-3"
                    >
                      <Link
                        href="/register"
                        aria-current={isActive('/register') ? 'page' : undefined}
                      >
                        Create account
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>

      <footer className="border-t border-border bg-surface-subtle/70 py-10 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <MeridianMark />
            <span className="font-display font-semibold text-foreground">Meridian</span>
            <span className="text-xs font-medium tracking-wide text-muted-foreground">
              Local airport schedules · Transparent fares &amp; policies
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <Link href="/flights" className="inline-flex min-h-9 items-center py-1 hover:text-foreground sm:min-h-8">
              Search Flights
            </Link>
            <Link href="/hotels" className="inline-flex min-h-9 items-center py-1 hover:text-foreground sm:min-h-8">
              Find Hotels
            </Link>
            <Link
              href="/itineraries/explore"
              className="inline-flex min-h-9 items-center py-1 hover:text-foreground sm:min-h-8"
            >
              Explore Itineraries
            </Link>
            <Link href="/blog" className="inline-flex min-h-9 items-center py-1 hover:text-foreground sm:min-h-8">
              Stories
            </Link>
            <Link href="/profile" className="inline-flex min-h-9 items-center py-1 hover:text-foreground sm:min-h-8">
              Profile
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
