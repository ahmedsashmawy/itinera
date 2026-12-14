import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatePicker } from '../date-picker';
import { DateRangePicker, type DateRangeValue } from '../date-range-picker';

const MIN_DATE = '2026-06-10';
const MAX_DATE = '2026-12-31';

/** The grid cell react-day-picker tags with the local `yyyy-MM-dd`. */
function dayButton(iso: string): HTMLButtonElement {
  const cell = document.querySelector(`[data-day="${iso}"]`);
  if (!cell) throw new Error(`day ${iso} is not on the calendar`);
  const button = cell.querySelector('button');
  if (!button) throw new Error(`day ${iso} has no button`);
  return button;
}

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }

  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

beforeEach(() => {
  // Phones are never simulated here, so the pickers take the popover surface.
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      media: '',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderRangePicker() {
  const onChange = vi.fn();
  function Harness() {
    const [value, setValue] = React.useState<DateRangeValue>({});
    return (
      <DateRangePicker
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        minDate={MIN_DATE}
        maxDate={MAX_DATE}
        open
      />
    );
  }
  render(<Harness />);
  return onChange;
}

describe('DateRangePicker', () => {
  it('reports from and to as ISO dates and counts the nights between them', () => {
    const onChange = renderRangePicker();

    fireEvent.click(dayButton('2026-06-12'));
    expect(onChange).toHaveBeenLastCalledWith({ from: '2026-06-12', to: undefined });

    fireEvent.click(dayButton('2026-06-21'));
    expect(onChange).toHaveBeenLastCalledWith({ from: '2026-06-12', to: '2026-06-21' });
    expect(screen.getByText('9 nights')).toBeInTheDocument();
  });

  it('disables days before minDate and keeps the days after it on', () => {
    renderRangePicker();

    expect(document.querySelector('[data-day="2026-06-05"]')).toHaveAttribute('data-disabled', 'true');
    expect(dayButton('2026-06-05')).toBeDisabled();

    expect(document.querySelector('[data-day="2026-06-12"]')).not.toHaveAttribute('data-disabled');
    expect(dayButton('2026-06-12')).toBeEnabled();
  });

  it('reports a reversed second click as the new departure', () => {
    const onChange = renderRangePicker();

    fireEvent.click(dayButton('2026-06-21'));
    fireEvent.click(dayButton('2026-06-12'));

    expect(onChange).toHaveBeenLastCalledWith({ from: '2026-06-12', to: '2026-06-21' });
  });
});

describe('DatePicker', () => {
  it('closes on a pick and carries the ISO date on the hidden input', async () => {
    const onChange = vi.fn();
    function Harness() {
      const [value, setValue] = React.useState<string | undefined>(undefined);
      return (
        <DatePicker
          label="Date of birth"
          name="dateOfBirth"
          id="dateOfBirth"
          captionLayout="dropdown"
          maxDate={MAX_DATE}
          value={value}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<Harness />);

    const hidden = document.querySelector<HTMLInputElement>('input[name="dateOfBirth"]');
    expect(hidden).not.toBeNull();
    expect(hidden).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: /Date of birth/ }));
    await screen.findByRole('dialog', { name: 'Date of birth' });

    fireEvent.click(dayButton('2026-12-05'));

    expect(onChange).toHaveBeenCalledWith('2026-12-05');
    expect(document.querySelector<HTMLInputElement>('input[name="dateOfBirth"]')).toHaveValue('2026-12-05');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
