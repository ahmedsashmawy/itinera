import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { roleHomePath } from '@/lib/auth/safe-next';
import { AuthShell } from '@/features/auth/auth-shell';
import { ForgotPasswordForm } from '@/features/auth/forgot-password-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Forgot password',
};

export default async function ForgotPasswordPage() {
  const session = await serverApiFetch<UserProfile>('/api/auth/me');
  if (session.ok && session.data) {
    if (session.data.mustChangePassword) {
      redirect('/change-password');
    }
    redirect(roleHomePath(session.data.role, session.data.providerType));
  }

  return (
    <AuthShell>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
