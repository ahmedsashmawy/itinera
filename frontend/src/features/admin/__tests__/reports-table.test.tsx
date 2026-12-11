import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportsTable } from '../reports-table';
import type { ReportView } from '../admin-data-types';
import type { PageMeta } from '@/lib/api/types';

interface ConfirmProps {
  title: string;
  onConfirm: () => void | Promise<void>;
}

const navMock = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), search: '' }));
const confirmMock = vi.hoisted(() => ({
  last: null as ConfirmProps | null,
  byTitle: new Map<string, ConfirmProps>(),
}));
const apiFetchMock = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const revalidateMock = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navMock.push, refresh: navMock.refresh }),
  usePathname: () => '/admin/reports',
  useSearchParams: () => new URLSearchParams(navMock.search),
}));
vi.mock('@/lib/api/client', () => ({ apiFetch: apiFetchMock }));
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('../moderation-revalidation', () => ({ revalidateModeratedContent: revalidateMock }));
vi.mock('@/components/shared/confirm-dialog', () => ({
  ConfirmDialog: (props: ConfirmProps) => {
    confirmMock.last = props;
    confirmMock.byTitle.set(props.title, props);
    return null;
  },
}));

const META: PageMeta = { page: 1, limit: 10, total: 1, totalPages: 1 };

const REPORT: ReportView = {
  _id: 'report-1',
  reporter: { _id: 'user-1', name: 'Nour', email: 'nour@example.com' },
  targetType: 'post',
  targetId: 'a'.repeat(24),
  target: { _id: 'post-1', type: 'post', exists: true, preview: 'A reported post' },
  reason: 'Spam',
  status: 'open',
  createdAt: '2026-12-08T10:00:00.000Z',
};

function renderTable(rows: ReportView[] = [REPORT], hasFilters = false) {
  return render(<ReportsTable rows={rows} meta={META} status="open" hasFilters={hasFilters} />);
}

describe('ReportsTable', () => {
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
    confirmMock.byTitle.clear();
    revalidateMock.mockReset();
    revalidateMock.mockResolvedValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('links a reported itinerary to the admin read-only view, and only an itinerary', () => {
    const itineraryId = 'b'.repeat(24);
    renderTable([
      REPORT,
      {
        ...REPORT,
        _id: 'report-2',
        targetType: 'itinerary',
        targetId: itineraryId,
        target: { _id: itineraryId, type: 'itinerary', exists: true, preview: 'A reported trip' },
      },
    ]);

    const links = screen.getAllByRole('link', { name: 'View itinerary' });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', `/admin/reports/itinerary/${itineraryId}`);
  });

  it('always toasts a failed Dismiss instead of swallowing it', async () => {
    apiFetchMock.mockRejectedValueOnce(new Error('Report service unavailable'));
    renderTable();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith('Report service unavailable'),
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('trims a pasted content ID before validating and deleting', async () => {
    const id = 'b'.repeat(24);
    renderTable();

    fireEvent.change(screen.getByLabelText('Content ID'), { target: { value: `  ${id}  ` } });
    expect(screen.getByRole('button', { name: 'Hide content directly' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete content directly' }));
    expect(confirmMock.last?.title).toBe('Delete content directly?');

    await confirmMock.last?.onConfirm();
    expect(apiFetchMock).toHaveBeenCalledWith(`/api/admin/content/post/${id}`, {
      method: 'DELETE',
    });
    // GEN-10: the cached public pages drop the deleted content at once.
    expect(revalidateMock).toHaveBeenCalledWith('post');
  });

  it('refreshes cached public pages after Hide, but not after Dismiss', async () => {
    renderTable();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    expect(revalidateMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await confirmMock.byTitle.get('Hide this content?')?.onConfirm();
    await waitFor(() => expect(revalidateMock).toHaveBeenCalledWith('post'));
  });

  it('offers Clear filters when a filtered report list is empty', () => {
    renderTable([], true);

    expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute(
      'href',
      '/admin/reports',
    );
  });

  it('shows an inline field error instead of a toast when the content ID is invalid', () => {
    renderTable();

    fireEvent.click(screen.getByRole('button', { name: 'Delete content directly' }));

    const input = screen.getByLabelText('Content ID');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'direct-content-id-error');
    expect(screen.getByText('Enter a 24-character content ID.')).toHaveAttribute(
      'id',
      'direct-content-id-error',
    );
    expect(toastMock.error).not.toHaveBeenCalled();
    expect(confirmMock.byTitle.has('Delete content directly?')).toBe(false);
  });

  it('flags an invalid ID for Hide too, and the Hide button is not silently disabled', () => {
    renderTable();

    const hide = screen.getByRole('button', { name: 'Hide content directly' });
    expect(hide).toBeEnabled();

    fireEvent.click(hide);

    expect(screen.getByLabelText('Content ID')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a 24-character content ID.')).toBeInTheDocument();
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it('clears the content ID error as soon as the field is edited', () => {
    renderTable();

    fireEvent.click(screen.getByRole('button', { name: 'Delete content directly' }));
    expect(screen.getByText('Enter a 24-character content ID.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Content ID'), {
      target: { value: 'c'.repeat(24) },
    });

    expect(screen.queryByText('Enter a 24-character content ID.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Content ID')).not.toHaveAttribute('aria-invalid');
  });
});
