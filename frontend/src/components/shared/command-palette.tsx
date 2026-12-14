'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  Plane as AirplaneTiltIcon,
  BedDouble as BedIcon,
  Bell as BellIcon,
  BookOpen as BookOpenIcon,
  Briefcase as BriefcaseIcon,
  Building2 as BuildingsIcon,
  CalendarCheck as CalendarCheckIcon,
  CalendarDays as CalendarDaysIcon,
  Clock as ClockIcon,
  Compass as CompassIcon,
  Flag as FlagIcon,
  Heart as HeartIcon,
  Hotel as HotelIcon,
  LayoutDashboard as LayoutDashboardIcon,
  Search as MagnifyingGlassIcon,
  Monitor as MonitorIcon,
  Moon as MoonIcon,
  PlaneTakeoff as PlaneTakeoffIcon,
  CircleHelp as QuestionIcon,
  ScrollText as ScrollTextIcon,
  Sun as SunIcon,
  User as UserIcon,
  UserPlus as UserPlusIcon,
  Users as UsersIcon,
} from 'lucide-react';
import { SearchIcon } from '@/components/icons/search-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth/auth-context';
import { useTheme, type ThemeMode } from '@/lib/theme/theme-context';

const EXPLORE_ITEMS = [
  { href: '/flights', label: 'Flights', keywords: 'airports routes departures', Icon: AirplaneTiltIcon },
  { href: '/hotels', label: 'Hotels', keywords: 'stays rooms accommodations', Icon: BuildingsIcon },
  { href: '/itineraries/explore', label: 'Public Itineraries', keywords: 'trips multi-city plans', Icon: CompassIcon },
  { href: '/blog', label: 'Travel Stories', keywords: 'articles guides destination', Icon: BookOpenIcon },
] as const;

const WORKSPACE_ITEMS = [
  { href: '/bookings', label: 'My Bookings', keywords: 'reservations tickets', Icon: BriefcaseIcon },
  { href: '/itineraries', label: 'My Itineraries', keywords: 'trips planner', Icon: CompassIcon },
  { href: '/blog/mine', label: 'My Stories', keywords: 'drafts posts', Icon: BookOpenIcon },
  { href: '/favourites', label: 'Favourites', keywords: 'saved wishlist', Icon: HeartIcon },
  { href: '/notifications', label: 'Notifications', keywords: 'alerts updates', Icon: BellIcon },
  { href: '/profile', label: 'Profile and currency', keywords: 'account settings currency', Icon: UserIcon },
] as const;

const ADMIN_ITEMS = [
  { href: '/admin', label: 'Admin overview', keywords: 'console dashboard', Icon: LayoutDashboardIcon },
  { href: '/admin/accounts', label: 'Accounts', keywords: 'users members roles', Icon: UsersIcon },
  { href: '/admin/providers', label: 'Providers', keywords: 'airline hotel partners', Icon: BuildingsIcon },
  { href: '/admin/bookings', label: 'All bookings', keywords: 'reservations tickets', Icon: BriefcaseIcon },
  { href: '/admin/reports', label: 'Moderation reports', keywords: 'flags abuse review', Icon: FlagIcon },
  { href: '/admin/audit-logs', label: 'Audit logs', keywords: 'activity history trail', Icon: ScrollTextIcon },
  { href: '/admin/moderators', label: 'Create moderator', keywords: 'invite staff role', Icon: UserPlusIcon },
] as const;

const AIRLINE_MODERATOR_ITEMS = [
  { href: '/moderator/airline', label: 'Airline desk', keywords: 'overview dashboard', Icon: AirplaneTiltIcon },
  { href: '/moderator/airline/flights', label: 'Fleet & flights', keywords: 'schedule aircraft routes', Icon: PlaneTakeoffIcon },
] as const;

const HOTEL_MODERATOR_ITEMS = [
  { href: '/moderator/hotel', label: 'Hotel desk', keywords: 'overview dashboard', Icon: HotelIcon },
  { href: '/moderator/hotel/rooms', label: 'Rooms', keywords: 'inventory accommodation', Icon: BedIcon },
  { href: '/moderator/hotel/availability', label: 'Room availability', keywords: 'calendar inventory open', Icon: CalendarDaysIcon },
  { href: '/moderator/hotel/reservations', label: 'Reservations', keywords: 'bookings guests stays', Icon: CalendarCheckIcon },
] as const;

const THEME_ITEMS: Array<{ mode: ThemeMode; label: string; Icon: typeof SunIcon }> = [
  { mode: 'light', label: 'Light theme', Icon: SunIcon },
  { mode: 'dark', label: 'Dark theme', Icon: MoonIcon },
  { mode: 'system', label: 'System theme', Icon: MonitorIcon },
];

const COMMAND_ITEM_CLASS =
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-foreground outline-none aria-selected:bg-surface-subtle aria-selected:text-foreground data-[selected=true]:bg-surface-subtle';

const COMMAND_GROUP_HEADING_CLASS =
  '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground';

const emptySubscribe = () => () => {};
const getIsMacSnapshot = () =>
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
const getIsMacServerSnapshot = () => false;

/**
 * Global `Ctrl+K` / `Cmd+K` command palette powered by `cmdk`.
 */
export function CommandPalette() {
  const router = useRouter();
  const { user } = useAuth();
  const { setMode } = useTheme();
  const [open, setOpen] = React.useState(false);
  const [recent, setRecent] = React.useState<readonly string[]>([]);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const isMac = React.useSyncExternalStore(
    emptySubscribe,
    getIsMacSnapshot,
    getIsMacServerSnapshot,
  );
  const { ref: searchRef, triggerProps: searchTriggerProps } = useIconTrigger();

  // Roles are `user | moderator | admin`; moderators are split by providerType
  // rather than by a dedicated `airline_moderator` / `hotel_moderator` role.
  const isAdmin = user?.role === 'admin';
  const isAirlineModerator = user?.role === 'moderator' && user?.providerType === 'airline';
  const isHotelModerator = user?.role === 'moderator' && user?.providerType === 'hotel';

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.repeat && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = (href: string) => {
    setRecent((current) => [href, ...current.filter((item) => item !== href)].slice(0, 4));
    setOpen(false);
    router.push(href);
  };

  const recentItems = recent
    .map((href) => [...EXPLORE_ITEMS, ...WORKSPACE_ITEMS].find((item) => item.href === href))
    .filter(Boolean) as Array<{ href: string; label: string }>;

  const applyTheme = (mode: ThemeMode) => {
    setMode(mode);
    setOpen(false);
  };

  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        aria-keyshortcuts="Control+K Meta+K"
        className="inline-flex h-11 min-w-11 items-center justify-center gap-2 px-2.5 text-xs font-normal text-muted-foreground hover:text-foreground sm:h-10 sm:min-w-10 sm:px-3"
        {...searchTriggerProps}
      >
        <SearchIcon
          ref={searchRef}
          size={16}
          aria-hidden="true"
          className="size-4 shrink-0"
        />
        <span className="hidden items-center gap-2 lg:inline-flex">
          <span>Search…</span>
          <kbd
            aria-hidden="true"
            className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-muted-foreground"
          >
            {isMac ? '⌘K' : 'Ctrl K'}
          </kbd>
        </span>
        {/* Name from content so the accessible name contains the visible text
            ("label-content-name-mismatch"), with context for icon-only sizes. */}
        <span className="sr-only">Search… — open command palette</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          aria-modal="true"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
          overlayClassName="backdrop-blur-none"
          className="overflow-hidden p-0 sm:max-w-lg [&>button]:hidden"
        >
          <DialogTitle className="sr-only">Command palette</DialogTitle>
          <DialogDescription className="sr-only">
            Jump to explore pages, workspace sections, or switch theme.
          </DialogDescription>

          <Command label="Global navigation" className="flex flex-col bg-card text-card-foreground">
            <div className="flex items-center gap-2 border-b border-border px-3.5">
              <MagnifyingGlassIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <Command.Input
                autoFocus
                placeholder="Jump to flights, hotels, itineraries, or theme…"
                className="h-12 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>

            <Command.List className="max-h-80 overscroll-contain overflow-y-auto p-2 [scroll-behavior:auto]">
              <Command.Empty className="py-8 text-center text-sm text-muted-foreground">
                No matching destinations or commands.
              </Command.Empty>

              {recentItems.length > 0 && (
                <Command.Group heading="Recent" className={COMMAND_GROUP_HEADING_CLASS}>
                  {recentItems.map((item) => (
                    <Command.Item
                      key={item.href}
                      value={`${item.label} recent`}
                      onSelect={() => navigate(item.href)}
                      className={COMMAND_ITEM_CLASS}
                    >
                      <ClockIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span>{item.label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}

              <Command.Group heading="Explore" className={COMMAND_GROUP_HEADING_CLASS}>
                {EXPLORE_ITEMS.map(({ href, label, keywords, Icon }) => (
                  <Command.Item
                    key={href}
                    value={`${label} ${keywords}`}
                    onSelect={() => navigate(href)}
                    className={COMMAND_ITEM_CLASS}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span>{label}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              {user ? (
                <Command.Group heading="Workspace" className={COMMAND_GROUP_HEADING_CLASS}>
                  {WORKSPACE_ITEMS.map(({ href, label, keywords, Icon }) => (
                    <Command.Item
                      key={href}
                      value={`${label} ${keywords}`}
                      onSelect={() => navigate(href)}
                      className={COMMAND_ITEM_CLASS}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span>{label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}

              {isAdmin ? (
                <Command.Group heading="Admin workspace" className={COMMAND_GROUP_HEADING_CLASS}>
                  {ADMIN_ITEMS.map(({ href, label, keywords, Icon }) => (
                    <Command.Item
                      key={href}
                      value={`${label} ${keywords}`}
                      onSelect={() => navigate(href)}
                      className={COMMAND_ITEM_CLASS}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span>{label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}

              {isAirlineModerator ? (
                <Command.Group heading="Airline workspace" className={COMMAND_GROUP_HEADING_CLASS}>
                  {AIRLINE_MODERATOR_ITEMS.map(({ href, label, keywords, Icon }) => (
                    <Command.Item
                      key={href}
                      value={`${label} ${keywords}`}
                      onSelect={() => navigate(href)}
                      className={COMMAND_ITEM_CLASS}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span>{label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}

              {isHotelModerator ? (
                <Command.Group heading="Hotel workspace" className={COMMAND_GROUP_HEADING_CLASS}>
                  {HOTEL_MODERATOR_ITEMS.map(({ href, label, keywords, Icon }) => (
                    <Command.Item
                      key={href}
                      value={`${label} ${keywords}`}
                      onSelect={() => navigate(href)}
                      className={COMMAND_ITEM_CLASS}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span>{label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}

              <Command.Group heading="Appearance" className={COMMAND_GROUP_HEADING_CLASS}>
                {THEME_ITEMS.map(({ mode, label, Icon }) => (
                  <Command.Item
                    key={mode}
                    value={`${label} appearance theme`}
                    onSelect={() => applyTheme(mode)}
                    className={COMMAND_ITEM_CLASS}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span>{label}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading="Help" className={COMMAND_GROUP_HEADING_CLASS}>
                <Command.Item
                  value="Help guide holds statuses currencies publishing"
                  onSelect={() => navigate('/help')}
                  className={COMMAND_ITEM_CLASS}
                >
                  <QuestionIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  <span>Help &amp; guides</span>
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
