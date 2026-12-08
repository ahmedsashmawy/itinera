import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResetUserPasswordButton } from '../reset-user-password-button';

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: toastMock,
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('ResetUserPasswordButton', () => {
  beforeEach(() => {
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens ConfirmDialog before calling the backend', () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
    vi.stubGlobal('fetch', fetchMock);

    render(<ResetUserPasswordButton userId="u-1" userName="Nour Hassan" />);

    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));

    expect(screen.getByText('Reset password for Nour Hassan?')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('resets password on confirm, displays temp password, notifies parent, and avoids browser storage', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () =>
        jsonResponse({
          userId: 'u-1',
          temporaryPassword: 'TempPass99x',
          mustChangePassword: true,
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const onReset = vi.fn();

    render(<ResetUserPasswordButton userId="u-1" userName="Nour Hassan" onReset={onReset} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    const dialogActions = screen.getAllByRole('button', { name: 'Reset password' });
    fireEvent.click(dialogActions[dialogActions.length - 1]!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/users/u-1/reset-password',
        expect.objectContaining({ method: 'POST', credentials: 'include' }),
      );
    });

    const passwordInput = await screen.findByLabelText('Temporary password');
    expect(passwordInput).toHaveValue('TempPass99x');
    expect(onReset).toHaveBeenCalledWith('TempPass99x');
    expect(toastMock.success).toHaveBeenCalledWith('Temporary password issued for Nour Hassan.');
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('copies the temporary password to clipboard and updates button state', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () =>
        jsonResponse({
          userId: 'u-2',
          temporaryPassword: 'CopyMe42Ab',
          mustChangePassword: true,
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<ResetUserPasswordButton userId="u-2" userName="Tariq Ali" />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    const dialogActions = screen.getAllByRole('button', { name: 'Reset password' });
    fireEvent.click(dialogActions[dialogActions.length - 1]!);

    await screen.findByLabelText('Temporary password');

    fireEvent.click(screen.getByRole('button', { name: /copy/i }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('CopyMe42Ab'));
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument();
    expect(toastMock.success).toHaveBeenCalledWith('Temporary password copied.', {
      id: 'meridian-clipboard-copy',
    });
  });

  it('clears the temporary password from the DOM when closed via Done', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () =>
        jsonResponse({
          userId: 'u-3',
          temporaryPassword: 'ClearOnClose8',
          mustChangePassword: true,
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<ResetUserPasswordButton userId="u-3" userName="Salma Omar" />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    const dialogActions = screen.getAllByRole('button', { name: 'Reset password' });
    fireEvent.click(dialogActions[dialogActions.length - 1]!);

    await screen.findByLabelText('Temporary password');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(screen.queryByLabelText('Temporary password')).not.toBeInTheDocument();
    });
  });

  it('shows error toast and keeps temp-password dialog closed on 403 error', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () =>
        jsonResponse(
          {
            statusCode: 403,
            error: 'FORBIDDEN',
            message: 'Administrator passwords are not reset through this route.',
            details: [],
          },
          403,
        ),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<ResetUserPasswordButton userId="admin-1" userName="Root Admin" />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    const dialogActions = screen.getAllByRole('button', { name: 'Reset password' });
    fireEvent.click(dialogActions[dialogActions.length - 1]!);

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith(
        'Administrator passwords are not reset through this route.',
      );
    });
    expect(screen.queryByLabelText('Temporary password')).not.toBeInTheDocument();
  });
});
