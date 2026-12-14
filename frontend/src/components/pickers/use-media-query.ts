'use client';

import * as React from 'react';

/** SSR-safe media query: `false` on the server and the first client render. */
export function useMediaQuery(query: string): boolean {
  const subscribe = React.useCallback(
    (notify: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', notify);
      return () => mql.removeEventListener('change', notify);
    },
    [query],
  );
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Phones get bottom sheets; everything wider gets anchored popovers. */
export const SHEET_QUERY = '(max-width: 639.98px)';

/** Short viewports cannot fit an anchored popover under the sticky header. */
export const SHORT_VIEWPORT_QUERY = '(max-height: 760px)';
