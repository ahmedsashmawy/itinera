import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportContentButton } from '../report-content-button';

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

const authMock = vi.hoisted(() => ({
  user: null as { id: string; preferredCurrency: string } | null,
  isLoading: false,
  redirectToLogin: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('ReportContentButton', () => {
  beforeEach(() => {
    authMock.user = { id: 'user-1', preferredCurrency: 'USD' };
    authMock.isLoading = false;
    authMock.redirectToLogin.mockReset();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('redirects guests to login instead of opening the report dialog', () => {
    authMock.user = null;
    render(<ReportContentButton targetType="post" targetId="507f1f77bcf86cd799439011" />);

    fireEvent.click(screen.getByRole('button', { name: 'Report' }));

    expect(authMock.redirectToLogin).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/report this post/i)).not.toBeInTheDocument();
  });

  it('submits only the three whitelisted fields for a signed-in user', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ _id: 'report-1' }));
    vi.stubGlobal('fetch', fetchMock);
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    render(<ReportContentButton targetType="review" targetId="507f1f77bcf86cd799439012" />);
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));

    const reason = await screen.findByLabelText('Reason');
    fireEvent.change(reason, { target: { value: '  This review is spam.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/reports',
        expect.objectContaining({ method: 'POST', credentials: 'include' }),
      ),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({
      targetType: 'review',
      targetId: '507f1f77bcf86cd799439012',
      reason: 'This review is spam.',
    });
    expect(toastMock.success).toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('shows a friendly message for 409 DUPLICATE without throwing', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          statusCode: 409,
          error: 'DUPLICATE',
          message: 'You have already reported this item.',
          details: [],
        },
        409,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(<ReportContentButton targetType="itinerary" targetId="507f1f77bcf86cd799439013" />);
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    fireEvent.change(await screen.findByLabelText('Reason'), {
      target: { value: 'Copied content' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));

    expect(await screen.findByText('You have already reported this item.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('You have already reported this item.');
    expect(screen.getByText('Already reported')).toBeInTheDocument();
    expect(toastMock.error).toHaveBeenCalledWith('You have already reported this item.');
  });
});
