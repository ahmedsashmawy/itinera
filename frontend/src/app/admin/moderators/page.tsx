import type { Metadata } from 'next';
import { ModeratorCreateForm } from '@/features/admin/moderator-create-form';
import { requireAdmin } from '@/features/admin/server-auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Admin · Moderators' };

export default async function AdminModeratorsPage() {
  const admin = await requireAdmin();
  if (!admin) return null;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">Create a moderator</h2>
        <p className="text-sm text-muted-foreground">
          The airline or hotel must already exist; creation only binds the account to it.
        </p>
      </div>
      <ModeratorCreateForm />
    </section>
  );
}
