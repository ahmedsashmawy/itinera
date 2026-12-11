import Link from 'next/link';
import { ShieldSlashIcon } from '@phosphor-icons/react/dist/ssr';
import { Button } from '@/components/ui/button';
import { AirlineSubnav } from '@/features/airline-moderator/airline-subnav';
import { requireAirlineModerator } from '@/features/airline-moderator/server-auth';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Airline desk',
};

export default async function AirlineModeratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const moderator = await requireAirlineModerator();

  if (!moderator) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-20 sm:px-6">
        <div className="flex size-12 items-center justify-center rounded-full bg-status-danger-bg text-status-danger">
          <ShieldSlashIcon aria-hidden="true" weight="duotone" className="size-6" />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-2xl font-semibold text-foreground">
            This workspace is for airline moderators
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your account does not have airline moderator access, so no airline data has been
            loaded. If you expected access, contact a team administrator.
          </p>
        </div>
        <div>
          <Button asChild variant="outline">
            <Link href="/">Return home</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="font-display text-3xl font-semibold text-foreground">Airline desk</h1>
          <p className="text-sm text-muted-foreground">
            Your airline profile, policies, flight schedule and passenger manifests.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">Signed in as {moderator.email}</p>
      </header>
      <AirlineSubnav />
      {children}
    </div>
  );
}
