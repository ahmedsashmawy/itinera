import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountsTable } from '../accounts-table';
import type { AccountView } from '../types';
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
  usePathname: () => '/admin/accounts',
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
vi.mock('../reset-user-password-button', () => ({
  ResetUserPasswordButton: ({ disabled, userName }: { disabled?: boolean; userName: string }) => (
    <button type="button" disabled={disabled}>
      Reset password for {userName}
    </button>
  ),
}));

const META: PageMeta = { page: 1, limit: 10, total: 3, totalPages: 1 };

function account(overrides: Partial<AccountView>): AccountView {
  return {
    _id: 'acct-1',
    name: 'Active User',
    email: 'active@example.com',
    role: 'user',
    status: 'active',
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderTable(
  rows: AccountView[],
  filters: { search: string; role?: AccountView['role']; status?: AccountView['status'] } = {
    search: '',
  },
) {
  return render(<AccountsTable rows={rows} meta={META} filters={filters} />);
}

describe('AccountsTable', () => {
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

  it('disables password reset for admins and deactivated accounts', () => {
    renderTable([
      account({ _id: 'admin-1', name: 'Root Admin', role: 'admin' }),
      account({ _id: 'deact-1', name: 'Dormant User', status: 'deactivated' }),
      account({ _id: 'active-1', name: 'Active User' }),
    ]);

    expect(screen.getByRole('button', { name: 'Reset password for Root Admin' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reset password for Dormant User' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reset password for Active User' })).toBeEnabled();
    expect(screen.getByText('Protected')).toBeInTheDocument();
  });

  it('uses a destructive confirmation for suspend and a default one for reactivate', async () => {
    renderTable([
      account({ _id: 'active-1', name: 'Active User' }),
      account({ _id: 'susp-1', name: 'Suspended User', status: 'suspended' }),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Suspend' }));
    expect(confirmMock.last?.title).toBe('Suspend Active User?');
    expect(confirmMock.last?.variant).toBe('destructive');

    await confirmMock.last?.onConfirm();
    expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/accounts/active-1/suspend', {
      method: 'PATCH',
    });
    expect(toastMock.success).toHaveBeenCalledWith('Active User is suspended.');

    fireEvent.click(screen.getByRole('button', { name: 'Reactivate' }));
    expect(confirmMock.last?.title).toBe('Reactivate Suspended User?');
    expect(confirmMock.last?.variant).toBe('default');
  });

  it('offers Clear filters when a filtered list is empty', () => {
    navMock.search = '?search=ghost';
    renderTable([], { search: 'ghost' });

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(navMock.push).toHaveBeenCalledWith('/admin/accounts');
  });
});
