import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { roleHomePath } from '@/lib/auth/safe-next';
import { RegisterForm } from '@/features/auth/register-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create account',
};

export default async function RegisterPage() {
  const session = await serverApiFetch<UserProfile>('/api/auth/me');
  if (session.ok && session.data) {
    if (session.data.mustChangePassword) {
      redirect('/change-password');
    }
    redirect(roleHomePath(session.data.role, session.data.providerType));
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <RegisterForm />
    </div>
  );
}
