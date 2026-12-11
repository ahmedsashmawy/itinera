import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeratorCreateForm } from '../moderator-create-form';

const apiFetchMock = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('@/lib/api/client', () => ({ apiFetch: apiFetchMock }));
vi.mock('sonner', () => ({ toast: toastMock }));

const AIRLINE_ID = 'a'.repeat(24);
const HOTEL_ID = 'b'.repeat(24);

function providerPayload() {
  return {
    data: [
      { id: AIRLINE_ID, type: 'airline', name: 'Sky Air', isActive: true },
      { id: HOTEL_ID, type: 'hotel', name: 'Nile View', isActive: true },
    ],
    meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
  };
}

function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ModeratorCreateForm />
    </QueryClientProvider>,
  );
}

async function chooseOption(trigger: HTMLElement, label: string) {
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole('option', { name: label }));
}

async function fillValidForm() {
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Nour Hassan' } });
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'nour@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Temporary password'), {
    target: { value: 'TempPass99' },
  });
  await chooseOption(screen.getByLabelText('Assigned provider'), 'Sky Air');
}

describe('ModeratorCreateForm', () => {
  beforeEach(() => {
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    Element.prototype.scrollIntoView ??= () => {};
    apiFetchMock.mockReset();
    apiFetchMock.mockImplementation(async (path: string) => {
      if (String(path).startsWith('/api/admin/providers')) return providerPayload();
      return { ok: true };
    });
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('loads only active providers', async () => {
    renderForm();

    await waitFor(() =>
      expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/providers?isActive=true&page=1'),
    );
    const provider = screen.getByLabelText('Assigned provider');
    await waitFor(() => expect(provider).toBeEnabled());
    fireEvent.click(provider);
    expect(await screen.findByRole('option', { name: 'Sky Air' })).toBeInTheDocument();
  });

  it('clears the selected provider when the provider type changes', async () => {
    renderForm();
    const provider = screen.getByLabelText('Assigned provider');
    await waitFor(() => expect(provider).toBeEnabled());

    await fillValidForm();
    expect(provider).toHaveTextContent('Sky Air');

    await chooseOption(screen.getByLabelText('Provider type'), 'Hotel');
    expect(provider).toHaveTextContent('Select a hotel');
  });

  it('offers Retry when providers cannot be loaded', async () => {
    apiFetchMock.mockRejectedValue(new Error('offline'));
    renderForm();

    const retry = await screen.findByRole('button', { name: 'Retry' });
    apiFetchMock.mockImplementation(async (path: string) =>
      String(path).startsWith('/api/admin/providers') ? providerPayload() : { ok: true },
    );
    fireEvent.click(retry);

    await waitFor(() =>
      expect(apiFetchMock).toHaveBeenCalledWith('/api/admin/providers?isActive=true&page=1'),
    );
    const provider = screen.getByLabelText('Assigned provider');
    await waitFor(() => expect(provider).toBeEnabled());
    fireEvent.click(provider);
    expect(await screen.findByRole('option', { name: 'Sky Air' })).toBeInTheDocument();
  });

  it('shows the created moderator email in the temporary-password dialog', async () => {
    renderForm();
    await waitFor(() => expect(screen.getByLabelText('Assigned provider')).toBeEnabled());
    await fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: /create moderator/i }));

    expect(await screen.findByText('Temporary password ready')).toBeInTheDocument();
    expect(screen.getByDisplayValue('nour@example.com')).toBeInTheDocument();
    expect(screen.getByDisplayValue('TempPass99')).toBeInTheDocument();
  });
});
