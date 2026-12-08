import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { roleHomePath, sanitizeNextPath } from '@/lib/auth/safe-next';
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
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <LoginForm nextUrl={resolved.next} />
    </div>
  );
}
