import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { roleHomePath, sanitizeNextPath } from '@/lib/auth/safe-next';
import { AuthShell } from '@/features/auth/auth-shell';
import { LoginForm } from '@/features/auth/login-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const resolved = await searchParams;
  const session = await serverApiFetch<UserProfile>('/api/auth/me');

  if (session.ok && session.data) {
    if (session.data.mustChangePassword) {
      redirect('/change-password');
    }
    const fallback = roleHomePath(session.data.role, session.data.providerType);
    redirect(resolved.next ? sanitizeNextPath(resolved.next, fallback) : fallback);
  }

  return (
    <AuthShell>
      <LoginForm nextUrl={resolved.next} />
    </AuthShell>
  );
}
