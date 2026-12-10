import Link from 'next/link';
import { ShieldSlashIcon } from '@phosphor-icons/react/dist/ssr';
import { Button } from '@/components/ui/button';
import { AdminSubnav } from '@/features/admin/admin-subnav';
import { requireAdmin } from '@/features/admin/server-auth';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Admin Console',
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  if (!admin) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-20 sm:px-6">
        <div className="flex size-12 items-center justify-center rounded-full bg-status-danger-bg text-status-danger">
          <ShieldSlashIcon aria-hidden="true" weight="duotone" className="size-6" />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-2xl font-semibold text-foreground">
            This workspace is for administrators
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your account does not have admin access, so no administrative data has been loaded.
            If you expected access, contact a team administrator.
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
          <h1 className="font-display text-3xl font-semibold text-foreground">Admin Console</h1>
          <p className="text-sm text-muted-foreground">
            Accounts, providers, bookings and content moderation in one workspace.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">Signed in as {admin.email}</p>
      </header>
      <AdminSubnav />
      {children}
    </div>
  );
}
