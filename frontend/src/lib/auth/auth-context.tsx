'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { apiFetch } from '../api/client';
import type { UserProfile } from '../api/types';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  refreshUser: () => Promise<UserProfile | null>;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  redirectToLogin: (nextPath?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PUBLIC_GUEST_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/change-password',
]);

export function AuthProvider({
  children,
  initialUser,
}: {
  children: ReactNode;
  /**
   * Optional pre-resolved session (e.g. from a server shell or a test). When it
   * is omitted the provider resolves `/api/auth/me` on mount; `isLoading` stays
   * true until that finishes so consumers never paint a guest-only flash.
   */
  initialUser?: UserProfile | null;
}) {
  const [user, setUser] = useState<UserProfile | null>(initialUser ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(initialUser === undefined);
  const router = useRouter();
  const pathname = usePathname();

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const profile = await apiFetch<UserProfile>('/api/auth/me');
      setUser(profile);
      return profile;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // ISR: the root layout no longer reads cookies, so the session is resolved
    // here on mount. A supplied `initialUser` (server shell/test) skips the call.
    if (initialUser !== undefined) return;
    let active = true;
    apiFetch<UserProfile>('/api/auth/me')
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialUser]);

  // ACC-07a: Enforce temporary-password gate before accessing any app route.
  useEffect(() => {
    if (
      user?.mustChangePassword &&
      pathname &&
      !PUBLIC_GUEST_PATHS.has(pathname)
    ) {
      router.replace('/change-password');
    }
  }, [user?.mustChangePassword, pathname, router]);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      router.push('/login');
      router.refresh();
    }
  }, [router]);

  const redirectToLogin = useCallback(
    (nextPath?: string) => {
      const target =
        nextPath ??
        (typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : pathname || '/');
      router.push(`/login?next=${encodeURIComponent(target)}`);
    },
    [pathname, router],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      refreshUser,
      setUser,
      logout,
      redirectToLogin,
    }),
    [user, isLoading, refreshUser, logout, redirectToLogin],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
