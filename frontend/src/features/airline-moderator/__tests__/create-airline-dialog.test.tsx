import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { CreateAirlineDialog } from '../create-airline-dialog';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

afterEach(cleanup);

describe('CreateAirlineDialog', () => {
  it('opens the form and validates the IATA code before sending', async () => {
    render(<CreateAirlineDialog />);

    fireEvent.click(screen.getByRole('button', { name: /add airline/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/airline name/i), {
      target: { value: 'EgyptAir' },
    });
    fireEvent.change(screen.getByLabelText(/iata code/i), {
      target: { value: 'MS1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create airline/i }));

    await waitFor(() => {
      expect(screen.getByText(/use two to four letters/i)).toBeInTheDocument();
    });
  });
});
