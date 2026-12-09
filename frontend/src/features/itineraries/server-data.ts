import { redirect } from 'next/navigation';
import { publicIsrFetch, publicIsrFetchAll, serverApiFetch } from '@/lib/api/server';
import { roleHomePath } from '@/lib/auth/safe-next';
import type {
  AirportRow,
  CityRow,
  CountryRow,
  CurrencyRow,
  UserProfile,
} from '@/lib/api/types';

/**
 * P8 reference loaders. Reference collections are public and change rarely, so
 * they use the cookie-free cached reader from `@/lib/api/server` instead of
 * re-capturing and forwarding cookies on every itinerary page. Only the auth
 * guard forwards the caller's cookies.
 */
export function loadCities(): Promise<CityRow[]> {
  return publicIsrFetchAll<CityRow>('/api/reference/cities');
}

export function loadCountries(): Promise<CountryRow[]> {
  return publicIsrFetchAll<CountryRow>('/api/reference/countries');
}

export function loadCurrencies(): Promise<CurrencyRow[]> {
  return publicIsrFetchAll<CurrencyRow>('/api/reference/currencies');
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
 * `GET /api/airports` returns the whole seeded collection (not paginated), so
 * the editor's flight finder reads it once through the cookie-free cache.
 */
export async function loadAirports(): Promise<AirportRow[]> {
  const airports = await publicIsrFetch<AirportRow[]>('/api/airports');
  return Array.isArray(airports) ? airports : [];
}

/**
 * Auth guard for every `/itineraries/**` owner route: ACC-10 sign-in redirect,
 * forced password change, and the `user` role boundary from P8 §2.
 *
 * Backend outages (>= 500) throw so the route error boundary can retry instead
 * of bouncing a signed-in traveller to `/login`.
 */
export async function requireItineraryUser(nextPath: string): Promise<UserProfile> {
  const profile = await serverApiFetch<UserProfile>('/api/users/me');

  if (!profile.ok || !profile.data) {
    if (profile.status >= 500) {
      throw new Error(
        profile.error?.message ?? 'The account service is temporarily unavailable.',
      );
    }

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
    redirect(roleHomePath(profile.data.role, profile.data.providerType));
  }

  return profile.data;
}
