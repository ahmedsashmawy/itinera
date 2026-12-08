import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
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
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <ChangePasswordForm forcedByAdmin={session.data.mustChangePassword} />
    </div>
  );
}
