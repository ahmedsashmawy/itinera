import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { AuthShell } from '@/features/auth/auth-shell';
import { ChangePasswordForm } from '@/features/auth/change-password-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Change password',
};

export default async function ChangePasswordPage() {
  const session = await serverApiFetch<UserProfile>('/api/auth/me');
  if (!session.ok || !session.data) {
    redirect('/login?next=%2Fchange-password');
  }

  return (
    <AuthShell>
      <ChangePasswordForm forcedByAdmin={session.data.mustChangePassword} />
    </AuthShell>
  );
}
