'use client';

import * as React from 'react';

export const THEME_COOKIE_NAME = 'meridian-theme';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_INIT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )meridian-theme=(light|dark|system)(?:;|$)/);var t=m?m[1]:'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(_){}})();`;

const THEME_COLOR_LIGHT = '#fffefa';
const THEME_COLOR_DARK = '#1c1a17';

const modeListeners = new Set<() => void>();

function isValidThemeMode(value: string | undefined): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

function readThemeCookie(): ThemeMode {
  if (typeof document === 'undefined') return 'system';
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${THEME_COOKIE_NAME}=(light|dark|system)(?:;|$)`),
  );
  return match && isValidThemeMode(match[1]) ? match[1] : 'system';
}

function writeThemeCookie(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const secure =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${THEME_COOKIE_NAME}=${mode}; Path=/; SameSite=Lax; Max-Age=31536000${secure}`;
}

function subscribeMode(callback: () => void): () => void {
  modeListeners.add(callback);
  return () => {
    modeListeners.delete(callback);
  };
}

function getModeSnapshot(): ThemeMode {
  return readThemeCookie();
}

function getServerModeSnapshot(): ThemeMode {
  return 'system';
}

function subscribeSystemDark(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', callback);
  return () => {
    mq.removeEventListener('change', callback);
  };
}

function getSystemDarkSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getServerSystemDarkSnapshot(): boolean {
  return false;
}

function syncDocumentTheme(mode: ThemeMode, resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;

  const existingOverride = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"][data-meridian-override]',
  );
  if (mode === 'system') {
    existingOverride?.remove();
    return;
  }
  const color = resolved === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
  if (existingOverride) {
    existingOverride.content = color;
  } else {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = color;
    meta.setAttribute('data-meridian-override', 'true');
    document.head.appendChild(meta);
  }
}

export interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
  mode: 'system',
  resolvedTheme: 'light',
  setMode: () => {},
});

/**
 * Cookie-backed Light / Dark / System theme provider.
 * Uses `document.cookie` (`meridian-theme`) instead of `localStorage` so
 * `ACC-19` zero-browser-storage checks pass and SSR/ISR routes stay cacheable.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const mode = React.useSyncExternalStore(
    subscribeMode,
    getModeSnapshot,
    getServerModeSnapshot,
  );
  const systemDark = React.useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    getServerSystemDarkSnapshot,
  );

  const resolvedTheme: ResolvedTheme =
    mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  React.useEffect(() => {
    syncDocumentTheme(mode, resolvedTheme);
  }, [mode, resolvedTheme]);

  const setMode = React.useCallback((nextMode: ThemeMode) => {
    writeThemeCookie(nextMode);
    const nextResolved: ResolvedTheme =
      nextMode === 'system' ? (getSystemDarkSnapshot() ? 'dark' : 'light') : nextMode;
    syncDocumentTheme(nextMode, nextResolved);
    modeListeners.forEach((listener) => listener());
  }, []);

  const value = React.useMemo<ThemeContextValue>(
    () => ({ mode, resolvedTheme, setMode }),
    [mode, resolvedTheme, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return React.useContext(ThemeContext);
}
