import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type {
  CityRow,
  CountryRow,
  CurrencyRow,
  PagedResponse,
  UserProfile,
} from '@/lib/api/types';

/**
 * P8 page data loaders. Authenticated itinerary routes forward the caller's
 * cookies through `serverApiFetch`; the cookie-free ISR readers land with the
 * public explore PR.
 */

async function loadAllAuthenticated<T>(path: string): Promise<T[]> {
  const first = await serverApiFetch<PagedResponse<T>>(
    `${path}${path.includes('?') ? '&' : '?'}page=1`,
  );
  if (!first.ok || !first.data) return [];

  const totalPages = Math.min(Math.max(first.data.meta.totalPages, 1), 25);
  if (totalPages === 1) return first.data.data;

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      serverApiFetch<PagedResponse<T>>(
        `${path}${path.includes('?') ? '&' : '?'}page=${index + 2}`,
      ),
    ),
  );

  return [
    ...first.data.data,
    ...rest.flatMap((page) => (page.ok && page.data ? page.data.data : [])),
  ];
}

export async function loadCities(): Promise<CityRow[]> {
  return loadAllAuthenticated<CityRow>('/api/reference/cities');
}

export async function loadCountries(): Promise<CountryRow[]> {
  return loadAllAuthenticated<CountryRow>('/api/reference/countries');
}

export async function loadCurrencies(): Promise<CurrencyRow[]> {
  return loadAllAuthenticated<CurrencyRow>('/api/reference/currencies');
}

export interface PageReferenceData {
  cities: CityRow[];
  countries: CountryRow[];
  currencies: CurrencyRow[];
}

export async function loadPageReferences(): Promise<PageReferenceData> {
  const [cities, countries, currencies] = await Promise.all([
    loadCities(),
    loadCountries(),
    loadCurrencies(),
  ]);
  return { cities, countries, currencies };
}

/**
 * Auth guard for every `/itineraries/**` owner route: ACC-10 sign-in redirect,
 * forced password change, and the `user` role boundary from P8 §2.
 */
export async function requireItineraryUser(nextPath: string): Promise<UserProfile> {
  const profile = await serverApiFetch<UserProfile>('/api/users/me');

  if (!profile.ok || !profile.data) {
    // `mustChangePassword` locks every route except `/change-password`.
    if (profile.status === 403) {
      const session = await serverApiFetch<UserProfile>('/api/auth/me');
      if (session.ok && session.data?.mustChangePassword) {
        redirect('/change-password');
      }
    }
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (profile.data.role !== 'user') {
    redirect('/');
  }

  return profile.data;
}
