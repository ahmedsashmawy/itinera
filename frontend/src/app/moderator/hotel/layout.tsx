import { HotelModeratorSubnav } from '@/features/hotel-moderator/hotel-moderator-subnav';
import { loadSessionUser } from '@/features/hotel-moderator/server-auth';
import { isHotelModerator } from '@/features/hotel-bookings/hotel-booking-model';

/**
 * Shared chrome for the hotel moderator workspace (`/moderator/hotel/**`). The
 * workspace tabs show only for a hotel moderator; each page runs its own server
 * guard (redirect to login, temporary password, or a role notice) so no hotel data
 * is fetched for anyone else.
 */
export const dynamic = 'force-dynamic';

export default async function HotelModeratorLayout({ children }: { children: React.ReactNode }) {
  const user = await loadSessionUser();

  if (!isHotelModerator(user) || user.mustChangePassword) return children;

  return (
    <>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pt-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="font-display text-3xl font-semibold text-foreground">Hotel desk</h1>
            <p className="text-sm text-muted-foreground">
              Hotel moderator workspace: your property profile, rooms, availability and reservations.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">Signed in as {user.email}</p>
        </header>
        <HotelModeratorSubnav />
      </div>
      {children}
    </>
  );
}
