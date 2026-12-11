import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProvidersTable } from '../providers-table';
import type { ProviderListItem } from '../types';
import type { PageMeta } from '@/lib/api/types';

interface ConfirmProps {
  title: string;
  variant?: string;
  onConfirm: () => void | Promise<void>;
}

const navMock = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), search: '' }));
const confirmMock = vi.hoisted(() => ({ last: null as ConfirmProps | null }));
const apiFetchMock = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navMock.push, refresh: navMock.refresh }),
  usePathname: () => '/admin/providers',
  useSearchParams: () => new URLSearchParams(navMock.search),
}));
vi.mock('@/lib/api/client', () => ({ apiFetch: apiFetchMock }));
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('@/components/shared/confirm-dialog', () => ({
  ConfirmDialog: (props: ConfirmProps) => {
    confirmMock.last = props;
    return null;
  },
}));

const META: PageMeta = { page: 1, limit: 10, total: 2, totalPages: 1 };

function provider(overrides: Partial<ProviderListItem>): ProviderListItem {
  return {
    id: 'provider-1',
    type: 'airline',
    name: 'Sky Air',
    isActive: true,
    ...overrides,
  };
}

function renderTable(rows: ProviderListItem[]) {
  return render(<ProvidersTable rows={rows} meta={META} />);
}

describe('ProvidersTable', () => {
  beforeEach(() => {
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    navMock.search = '';
    navMock.push.mockReset();
    navMock.refresh.mockReset();
    apiFetchMock.mockReset();
    apiFetchMock.mockResolvedValue(undefined);
    toastMock.success.mockReset();
    toastMock.error.mockReset();
    confirmMock.last = null;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('offers enabled admin create actions for airlines and hotels (FLT-01, HTL-01)', () => {
    renderTable([provider({})]);

    expect(screen.getByRole('button', { name: /add airline/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /add hotel/i })).toBeEnabled();
  });

  it('uses destructive confirmation for deactivate and default for reactivate', async () => {
    renderTable([
      provider({ id: 'provider-a', name: 'Sky Air', isActive: true }),
      provider({ id: 'provider-b', name: 'Nile View', type: 'hotel', isActive: false }),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(confirmMock.last?.title).toBe('Deactivate Sky Air?');
    expect(confirmMock.last?.variant).toBe('destructive');

    await confirmMock.last?.onConfirm();
    expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/providers/airline/provider-a/deactivate', {
      method: 'PATCH',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Reactivate' }));
    expect(confirmMock.last?.title).toBe('Reactivate Nile View?');
    expect(confirmMock.last?.variant).toBe('default');
  });

  it('offers Clear filters when a filtered list is empty', () => {
    navMock.search = '?q=missing';
    renderTable([]);

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(navMock.push).toHaveBeenCalledWith('/admin/providers');
  });
});
