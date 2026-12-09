import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import { CreateAirlineDialog } from '../create-airline-dialog';

const apiFetchMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

afterEach(() => {
  cleanup();
  apiFetchMock.mockReset();
});

async function openDialog() {
  render(<CreateAirlineDialog />);
  fireEvent.click(screen.getByRole('button', { name: /add airline/i }));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
}

function fillName(value: string) {
  fireEvent.change(screen.getByLabelText(/airline name/i), { target: { value } });
}

function fillCode(value: string) {
  fireEvent.change(screen.getByLabelText(/iata code/i), { target: { value } });
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: /create airline/i }));
}

describe('CreateAirlineDialog', () => {
  it('opens the form and validates the IATA code before sending', async () => {
    await openDialog();

    fillName('EgyptAir');
    fillCode('MS1');
    submit();

    await waitFor(() => {
      expect(screen.getByText(/use two to four letters/i)).toBeInTheDocument();
    });
    expect(apiFetchMock).not.toHaveBeenCalled();
  });

  it('lists only the fields that actually failed in the error summary', async () => {
    await openDialog();

    fillName('E');
    fillCode('MS1');
    submit();

    await waitFor(() => {
      expect(screen.getByText(/please fix the following fields/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /review airline name/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /review iata code/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /review logo url/i })).not.toBeInTheDocument();
  });

  it('hides the summary when a single field fails', async () => {
    await openDialog();

    fillName('EgyptAir');
    fillCode('MS1');
    submit();

    await waitFor(() => {
      expect(screen.getByText(/use two to four letters/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/please fix the following fields/i)).not.toBeInTheDocument();
  });

  it('does not list healthy fields when the server rejects a valid form', async () => {
    apiFetchMock.mockRejectedValue(
      new ApiRequestError({
        message: 'An airline with this code already exists.',
        statusCode: 409,
        error: 'CONFLICT',
      }),
    );

    await openDialog();

    fillName('EgyptAir');
    fillCode('MS');
    submit();

    await waitFor(() => {
      expect(screen.getByText(/already exists/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/please fix the following fields/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /review airline name/i })).not.toBeInTheDocument();
  });
});
