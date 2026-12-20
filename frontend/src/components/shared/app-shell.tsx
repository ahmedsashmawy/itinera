'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import {
  Plane as AirplaneTiltIcon,
  BookOpen as BookOpenIcon,
  Briefcase as BriefcaseIcon,
  Monitor as MonitorIcon,
  Moon as MoonIcon,
  CircleHelp as QuestionIcon,
  Shield as ShieldIcon,
  LogOut as SignOutIcon,
  Sun as SunIcon,
  User as UserIcon,
} from 'lucide-react';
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
import {
  RoutePendingIndicator,
  ViewTransitionLink,
} from '@/components/shared/motion-primitives';
import { NAV_SECTIONS, SiteNav, isSectionActive } from '@/components/shared/site-nav';
import { CommandPalette } from '@/components/shared/command-palette';
import { ItineraLogo } from '@/components/shared/itinera-logo';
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

const MOBILE_ACCOUNT_NAV = [
  { href: '/bookings', label: 'My Bookings' },
  { href: '/itineraries', label: 'My Itineraries' },
  { href: '/blog/mine', label: 'My Stories' },
  { href: '/favourites', label: 'Favourites' },
  { href: '/notifications', label: 'Notifications' },
  { href: '/profile', label: 'Profile and currency' },
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
      <header
        style={{ viewTransitionName: 'site-header' }}
        className="sticky top-0 z-40 border-b border-border bg-card/96 pt-[env(safe-area-inset-top,0px)] md:bg-card/92 md:backdrop-blur-md"
      >
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-2.5 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-1.5 lg:gap-6">
            <div className="flex items-center lg:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="relative size-11 before:absolute before:-inset-1 before:content-['']"
                    aria-label="Open menu"
                    {...menuTriggerProps}
                  >
                    <MenuIcon
                      ref={menuRef}
                      size={20}
                      aria-hidden="true"
                      className="size-4.5 sm:size-5"
                    />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  aria-modal="true"
                  onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    firstMobileLinkRef.current?.focus();
                  }}
                >
                  <SheetHeader>
                    <SheetTitle className="flex items-center">
                      <ItineraLogo title={null} className="h-8" />
                      <span className="sr-only">Itinera navigation</span>
                    </SheetTitle>
                    <SheetDescription>Flights, hotels, itineraries and stories</SheetDescription>
                  </SheetHeader>
                  <nav aria-label="Mobile navigation" className="flex flex-col gap-1 pt-4">
                    {NAV_SECTIONS.map((section, sectionIndex) => (
                      <div key={section.id} className="flex flex-col gap-0.5 pb-3">
                        <p className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">{section.label}</p>
                        {section.links.map((link, linkIndex) => {
                          const current = pathname === link.href;
                          return (
                            <ViewTransitionLink
                              key={`${link.href}-${link.title}`}
                              ref={sectionIndex === 0 && linkIndex === 0 ? firstMobileLinkRef : undefined}
                              href={link.href}
                              onClick={() => setMobileOpen(false)}
                              aria-current={current ? 'page' : undefined}
                              className={cn(
                                'flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium transition-colors',
                                current ? 'bg-surface-subtle text-foreground' : 'text-foreground hover:bg-surface-subtle',
                              )}
                            >
                              <link.icon
                                aria-hidden="true"
                                fill={current || isSectionActive(section, pathname) ? "currentColor" : "none"}
                                className="size-5 text-primary"
                              />
                              {link.title}
                            </ViewTransitionLink>
                          );
                        })}
                      </div>
                    ))}
                    {user && (
                      <>
                        <div className="my-2 h-px bg-border" />
                        {MOBILE_ACCOUNT_NAV.map((item) => (
                          <ViewTransitionLink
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
                          </ViewTransitionLink>
                        ))}
                        {roleWorkspace && (
                          <ViewTransitionLink
                            href={roleWorkspace.href}
                            onClick={() => setMobileOpen(false)}
                            aria-current={isActive(roleWorkspace.href) ? 'page' : undefined}
                            className={cn(
                              'rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors',
                              isActive(roleWorkspace.href)
                                ? 'bg-primary text-primary-foreground'
                                : 'text-accent-strong hover:bg-surface-subtle',
                            )}
                          >
                            {roleWorkspace.label}
                          </ViewTransitionLink>
                        )}
                      </>
                    )}
                    {!user && !isLoading && (
                      <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
                        <Button asChild variant="outline" size="sm" className="min-h-11">
                          <ViewTransitionLink href="/login" onClick={() => setMobileOpen(false)}>
                            Sign in
                          </ViewTransitionLink>
                        </Button>
                        <Button asChild variant="accent" size="sm" className="min-h-11">
                          <ViewTransitionLink href="/register" onClick={() => setMobileOpen(false)}>
                            Create account
                          </ViewTransitionLink>
                        </Button>
                      </div>
                    )}
                    <div className="mt-auto border-t border-border pt-4">
                      <ViewTransitionLink
                        href="/help"
                        onClick={() => setMobileOpen(false)}
                        className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm text-foreground hover:text-primary"
                      >
                        <QuestionIcon aria-hidden="true" className="size-4" />
                        Help
                      </ViewTransitionLink>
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
                              className="min-h-11 gap-1.5 px-2 text-xs"
                            >
                              <Icon aria-hidden="true" fill={active ? "currentColor" : "none"} className="size-3.5" />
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

            <ViewTransitionLink
              href="/"
              aria-label="Itinera home"
              className="flex shrink-0 items-center rounded-md py-2 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {/* Keep the wordmark clear of the icon cluster at 320px. */}
              <ItineraLogo title={null} animated className="h-6 w-auto max-w-[4rem] sm:h-8 sm:max-w-none" />
            </ViewTransitionLink>

            <SiteNav pathname={pathname} />
            {roleWorkspace && (
              <ViewTransitionLink
                href={roleWorkspace.href}
                aria-current={isActive(roleWorkspace.href) ? 'page' : undefined}
                className={cn(
                  'relative hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-sm font-medium transition-colors xl:inline-flex',
                  isActive(roleWorkspace.href)
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-primary hover:bg-surface-subtle',
                )}
              >
                <ShieldIcon aria-hidden="true" fill={isActive(roleWorkspace.href) ? "currentColor" : "none"} className="size-3.5" />
                {roleWorkspace.label}
                <RoutePendingIndicator className="pointer-events-none absolute inset-x-2.5 bottom-0.5 h-0.5 w-auto rounded-full bg-accent" />
              </ViewTransitionLink>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            <CommandPalette />
            <ThemeToggle />
            {user ? (
              <>
                <div className="hidden sm:block">
                  <NotificationBell />
                </div>

                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    {/* Named by its content (WCAG 2.5.3): the visible name, then a
                        screen-reader suffix. Below `sm` only the avatar shows, so the
                        name stays in the accessible tree as sr-only text. */}
                    <Button variant="ghost" className="flex min-h-11 items-center gap-2 rounded-full pl-1.5 pr-3">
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
                        <ViewTransitionLink href="/bookings">
                          <AirplaneTiltIcon aria-hidden="true" className="size-4" />
                          <span>My Bookings</span>
                        </ViewTransitionLink>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <ViewTransitionLink href="/itineraries" {...itinerariesTriggerProps}>
                          <CompassIcon
                            ref={itinerariesRef}
                            size={16}
                            aria-hidden="true"
                            className="size-4"
                          />
                          <span>My Itineraries</span>
                        </ViewTransitionLink>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <ViewTransitionLink href="/blog/mine">
                          <BookOpenIcon aria-hidden="true" className="size-4" />
                          <span>My Stories</span>
                        </ViewTransitionLink>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <ViewTransitionLink href="/favourites" {...favouritesTriggerProps}>
                          <HeartIcon
                            ref={favouritesRef}
                            size={16}
                            aria-hidden="true"
                            className="size-4"
                          />
                          <span>Favourites</span>
                        </ViewTransitionLink>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                    {roleWorkspace && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem asChild>
                            <ViewTransitionLink href={roleWorkspace.href}>
                              <BriefcaseIcon aria-hidden="true" className="size-4" />
                              <span>{roleWorkspace.label}</span>
                            </ViewTransitionLink>
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem asChild>
                        <ViewTransitionLink href="/profile">
                          <UserIcon aria-hidden="true" className="size-4" />
                          <span>Profile and currency</span>
                        </ViewTransitionLink>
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
                    <Button asChild variant="ghost" size="sm" className="hidden min-h-11 px-2.5 sm:inline-flex sm:px-3">
                      <ViewTransitionLink href="/login">Sign in</ViewTransitionLink>
                    </Button>
                    <Button
                      asChild
                      variant={isActive('/register') ? 'secondary' : 'outline'}
                      size="sm"
                      className="min-h-11 px-2 text-xs sm:px-3 sm:text-sm"
                    >
                      <ViewTransitionLink
                        href="/register"
                        aria-current={isActive('/register') ? 'page' : undefined}
                      >
                        <span className="hidden min-[375px]:inline">Create account</span>
                        <span className="min-[375px]:hidden">Join</span>
                      </ViewTransitionLink>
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
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {/* The wordmark's painted letters sit 17.6% below its SVG box centre,
                so lift it to share the text baseline of the tagline and links. */}
            <ItineraLogo title={null} className="h-7 -translate-y-[17.6%]" />
            <span className="text-xs font-medium tracking-wide text-muted-foreground">
              Local airport schedules · Transparent fares &amp; policies
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <ViewTransitionLink href="/flights" className="inline-flex min-h-11 min-w-11 items-center py-1 hover:text-foreground">
              Search Flights
            </ViewTransitionLink>
            <ViewTransitionLink href="/hotels" className="inline-flex min-h-11 min-w-11 items-center py-1 hover:text-foreground">
              Find Hotels
            </ViewTransitionLink>
            <ViewTransitionLink
              href="/itineraries/explore"
              className="inline-flex min-h-11 min-w-11 items-center py-1 hover:text-foreground"
            >
              Explore Itineraries
            </ViewTransitionLink>
            <ViewTransitionLink href="/blog" className="inline-flex min-h-11 min-w-11 items-center py-1 hover:text-foreground">
              Stories
            </ViewTransitionLink>
            <ViewTransitionLink href="/profile" className="inline-flex min-h-11 min-w-11 items-center py-1 hover:text-foreground">
              Profile
            </ViewTransitionLink>
            <ViewTransitionLink href="/help" className="inline-flex min-h-11 min-w-11 items-center py-1 hover:text-foreground">
              Help
            </ViewTransitionLink>
          </div>
        </div>
      </footer>
    </div>
  );
}
