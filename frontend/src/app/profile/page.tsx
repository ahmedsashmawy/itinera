import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { CurrencyRow, PagedResponse, UserProfile } from '@/lib/api/types';
import { PLATFORM_CURRENCY } from '@/lib/format/money';
import { ProfilePanel } from '@/features/auth/profile-panel';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Profile and currency',
};

async function loadAllCurrencies(): Promise<CurrencyRow[]> {
  const first = await serverApiFetch<PagedResponse<CurrencyRow>>('/api/reference/currencies?page=1');
  if (!first.ok || !first.data) return [{ code: PLATFORM_CURRENCY, exponent: 2 }];

  const totalPages = first.data.meta.totalPages;
  if (totalPages <= 1) return first.data.data;

  const extraPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, idx) =>
      serverApiFetch<PagedResponse<CurrencyRow>>(`/api/reference/currencies?page=${idx + 2}`),
    ),
  );

  return [
    ...first.data.data,
    ...extraPages.flatMap((res) => (res.ok && res.data ? res.data.data : [])),
  ];
}

export default async function ProfilePage() {
  const [me, currencies] = await Promise.all([
    serverApiFetch<UserProfile>('/api/users/me'),
    loadAllCurrencies(),
  ]);

  if (!me.ok || !me.data) {
    if (me.status === 403) {
      const authMe = await serverApiFetch<UserProfile>('/api/auth/me');
      if (authMe.ok && authMe.data?.mustChangePassword) {
        redirect('/change-password');
      }
    }
    redirect('/login?next=%2Fprofile');
  }

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-semibold text-foreground">Account and preferences</h1>
        <p className="text-sm text-muted-foreground">
          Update your traveler profile and preferred display currency.
        </p>
      </div>
      <ProfilePanel initialProfile={me.data} currencies={currencies} />
    </div>
  );
}
