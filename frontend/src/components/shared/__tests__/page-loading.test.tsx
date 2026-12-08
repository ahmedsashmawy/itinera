import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PageLoading,
  resolveLoadingRoute,
  type PageLoadingVariant,
} from '../page-loading';
import { DynamicRouteLoading } from '../dynamic-route-loading';

const mockUsePathname = vi.fn<() => string | null>(() => '/');

vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}));

afterEach(() => {
  cleanup();
  mockUsePathname.mockReset();
  mockUsePathname.mockReturnValue('/');
});

describe('resolveLoadingRoute', () => {
  it('resolves home, auth, and profile routes with exact auth field counts', () => {
    expect(resolveLoadingRoute('/')).toMatchObject({ variant: 'home' });
    expect(resolveLoadingRoute(null)).toMatchObject({ variant: 'home' });
    expect(resolveLoadingRoute(undefined)).toMatchObject({ variant: 'home' });

    expect(resolveLoadingRoute('/login')).toMatchObject({ variant: 'auth', authFields: 2 });
    expect(resolveLoadingRoute('/register')).toMatchObject({ variant: 'auth', authFields: 3 });
    expect(resolveLoadingRoute('/forgot-password')).toMatchObject({
      variant: 'auth',
      authFields: 1,
    });
    expect(resolveLoadingRoute('/reset-password')).toMatchObject({
      variant: 'auth',
      authFields: 2,
    });
    expect(resolveLoadingRoute('/change-password')).toMatchObject({
      variant: 'auth',
      authFields: 3,
    });
    expect(resolveLoadingRoute('/verify-email')).toMatchObject({
      variant: 'auth',
      authFields: 1,
    });

    expect(resolveLoadingRoute('/profile')).toMatchObject({ variant: 'profile' });
  });

  it('orders specific editor, search, and table subroutes ahead of dynamic detail prefixes', () => {
    expect(resolveLoadingRoute('/flights')).toMatchObject({ variant: 'search' });
    expect(resolveLoadingRoute('/flights/book')).toMatchObject({ variant: 'editor' });
    expect(resolveLoadingRoute('/flights/flt-123')).toMatchObject({ variant: 'detail' });

    expect(resolveLoadingRoute('/hotels')).toMatchObject({ variant: 'search' });
    expect(resolveLoadingRoute('/hotels/htl-456')).toMatchObject({ variant: 'detail' });

    expect(resolveLoadingRoute('/blog')).toMatchObject({ variant: 'search' });
    expect(resolveLoadingRoute('/tags/cairo')).toMatchObject({ variant: 'search' });
    expect(resolveLoadingRoute('/blog/mine')).toMatchObject({ variant: 'table' });
    expect(resolveLoadingRoute('/blog/new')).toMatchObject({ variant: 'editor' });
    expect(resolveLoadingRoute('/blog/post-1/edit')).toMatchObject({ variant: 'editor' });
    expect(resolveLoadingRoute('/blog/post-1')).toMatchObject({ variant: 'detail' });
    expect(resolveLoadingRoute('/authors/auth-9')).toMatchObject({ variant: 'detail' });

    expect(resolveLoadingRoute('/itineraries')).toMatchObject({ variant: 'table' });
    expect(resolveLoadingRoute('/itineraries/new')).toMatchObject({ variant: 'editor' });
    expect(resolveLoadingRoute('/itineraries/explore')).toMatchObject({ variant: 'search' });
    expect(resolveLoadingRoute('/itineraries/itn-1/edit')).toMatchObject({ variant: 'editor' });
    expect(resolveLoadingRoute('/itineraries/itn-1')).toMatchObject({ variant: 'detail' });
    expect(resolveLoadingRoute('/itineraries/public/itn-1')).toMatchObject({ variant: 'detail' });

    expect(resolveLoadingRoute('/bookings')).toMatchObject({ variant: 'table' });
    expect(resolveLoadingRoute('/bookings/flights/fb-1')).toMatchObject({ variant: 'detail' });
    expect(resolveLoadingRoute('/bookings/hotels/hb-1')).toMatchObject({ variant: 'detail' });

    expect(resolveLoadingRoute('/checkout/flight/fb-1')).toMatchObject({ variant: 'editor' });
    expect(resolveLoadingRoute('/notifications')).toMatchObject({ variant: 'table' });
    expect(resolveLoadingRoute('/favourites')).toMatchObject({ variant: 'table' });
  });

  it('resolves admin and moderator dashboards vs nested table workspaces and normalizes paths', () => {
    expect(resolveLoadingRoute('/admin')).toMatchObject({ variant: 'dashboard' });
    expect(resolveLoadingRoute('/admin/accounts')).toMatchObject({ variant: 'table' });
    expect(resolveLoadingRoute('/admin/audit-logs')).toMatchObject({ variant: 'table' });

    expect(resolveLoadingRoute('/moderator/airline')).toMatchObject({ variant: 'dashboard' });
    expect(resolveLoadingRoute('/moderator/airline/flights')).toMatchObject({ variant: 'table' });
    expect(resolveLoadingRoute('/moderator/airline/flights/flt-1/bookings')).toMatchObject({
      variant: 'table',
    });

    expect(resolveLoadingRoute('/moderator/hotel')).toMatchObject({ variant: 'dashboard' });
    expect(resolveLoadingRoute('/moderator/hotel/availability')).toMatchObject({
      variant: 'dashboard',
    });
    expect(resolveLoadingRoute('/moderator/hotel/rooms')).toMatchObject({ variant: 'table' });
    expect(resolveLoadingRoute('/moderator/hotel/reservations')).toMatchObject({
      variant: 'table',
    });

    expect(resolveLoadingRoute('/flights/?from=CAI#top')).toMatchObject({ variant: 'search' });
    expect(resolveLoadingRoute('/unmapped-route')).toMatchObject({
      variant: 'detail',
      label: 'Loading page…',
    });
  });
});

describe('PageLoading', () => {
  const ALL_VARIANTS: PageLoadingVariant[] = [
    'home',
    'auth',
    'profile',
    'search',
    'detail',
    'table',
    'dashboard',
    'editor',
  ];

  it.each(ALL_VARIANTS)(
    'renders %s variant with accessible status role, visible label, and aria-hidden SVGs',
    (variant) => {
      const label = `Loading ${variant} state…`;
      const { container } = render(<PageLoading variant={variant} label={label} />);

      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('aria-live', 'polite');
      expect(status).toHaveAttribute('aria-busy', 'true');
      expect(status).toHaveAttribute('data-loading-variant', variant);
      expect(screen.getByText(label)).toBeInTheDocument();

      const svgs = Array.from(container.querySelectorAll('svg'));
      expect(svgs.length).toBeGreaterThan(0);
      for (const svg of svgs) {
        expect(svg).toHaveAttribute('aria-hidden', 'true');
      }
    },
  );
});

describe('DynamicRouteLoading', () => {
  it.each([
    { path: '/', expectedVariant: 'home', expectedText: 'Preparing Meridian atlas…' },
    { path: '/login', expectedVariant: 'auth', expectedText: 'Preparing sign in…' },
    { path: '/flights', expectedVariant: 'search', expectedText: 'Searching scheduled flights…' },
    { path: '/admin', expectedVariant: 'dashboard', expectedText: 'Loading admin analytics…' },
    {
      path: '/checkout/flight/123',
      expectedVariant: 'editor',
      expectedText: 'Loading checkout & fare policies…',
    },
  ])(
    'selects $expectedVariant layout dynamically when pathname is $path',
    ({ path, expectedVariant, expectedText }) => {
      mockUsePathname.mockReturnValue(path);
      render(<DynamicRouteLoading />);

      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('data-loading-variant', expectedVariant);
      expect(screen.getByText(expectedText)).toBeInTheDocument();
    },
  );
});
