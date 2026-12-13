import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Stepper } from '../stepper';
import { TravellersPicker, type TravellersValue } from '../travellers-picker';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  });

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

afterEach(cleanup);

function StepperHarness({ initial, min, max }: { initial: number; min?: number; max?: number }) {
  const [value, setValue] = React.useState(initial);
  return <Stepper label="Adults" value={value} min={min} max={max} onChange={setValue} />;
}

function PickerHarness({ initial }: { initial: TravellersValue }) {
  const [value, setValue] = React.useState(initial);
  return <TravellersPicker value={value} onChange={setValue} open />;
}

describe('Stepper', () => {
  it('increments and decrements with the keyboard and clamps at min and max', () => {
    render(<StepperHarness initial={1} min={1} max={3} />);
    const spin = screen.getByRole('spinbutton', { name: 'Adults' });

    expect(spin).toHaveAttribute('aria-valuenow', '1');
    expect(spin).toHaveAttribute('aria-valuemin', '1');
    expect(spin).toHaveAttribute('aria-valuemax', '3');

    fireEvent.keyDown(spin, { key: 'ArrowUp' });
    expect(spin).toHaveAttribute('aria-valuenow', '2');

    fireEvent.keyDown(spin, { key: 'ArrowRight' });
    expect(spin).toHaveAttribute('aria-valuenow', '3');

    fireEvent.keyDown(spin, { key: 'ArrowUp' });
    expect(spin).toHaveAttribute('aria-valuenow', '3');

    fireEvent.keyDown(spin, { key: 'ArrowDown' });
    expect(spin).toHaveAttribute('aria-valuenow', '2');

    fireEvent.keyDown(spin, { key: 'ArrowLeft' });
    fireEvent.keyDown(spin, { key: 'ArrowLeft' });
    expect(spin).toHaveAttribute('aria-valuenow', '1');

    fireEvent.keyDown(spin, { key: 'End' });
    expect(spin).toHaveAttribute('aria-valuenow', '3');

    fireEvent.keyDown(spin, { key: 'Home' });
    expect(spin).toHaveAttribute('aria-valuenow', '1');

    fireEvent.keyDown(spin, { key: 'PageUp' });
    expect(spin).toHaveAttribute('aria-valuenow', '3');

    fireEvent.keyDown(spin, { key: 'PageDown' });
    expect(spin).toHaveAttribute('aria-valuenow', '1');
  });
});

describe('TravellersPicker', () => {
  it('lowers infants when adults drops below them', () => {
    render(<PickerHarness initial={{ adults: 2, children: 0, infants: 2, cabin: 'economy' }} />);

    const adults = screen.getByRole('spinbutton', { name: 'Adults' });
    const infants = screen.getByRole('spinbutton', { name: 'Infants' });
    expect(adults).toHaveAttribute('aria-valuenow', '2');
    expect(infants).toHaveAttribute('aria-valuenow', '2');

    fireEvent.keyDown(adults, { key: 'ArrowDown' });

    expect(adults).toHaveAttribute('aria-valuenow', '1');
    expect(infants).toHaveAttribute('aria-valuenow', '1');
  });

  it('disables the adults increment at the seat cap and explains it', () => {
    render(<PickerHarness initial={{ adults: 9, children: 0, infants: 0, cabin: 'economy' }} />);

    const increase = screen.getByRole('button', { name: 'Increase Adults' });
    expect(increase).toBeDisabled();
    expect(increase).toHaveAttribute('title', 'Maximum 9 seats per booking');
    expect(screen.getByText('Maximum 9 seats per booking')).toBeInTheDocument();
  });

  it('calls onChange when a cabin card is selected', () => {
    const onChange = vi.fn();
    render(
      <TravellersPicker
        value={{ adults: 1, children: 0, infants: 0, cabin: 'economy' }}
        onChange={onChange}
        open
      />,
    );

    fireEvent.click(screen.getByRole('radio', { name: /Business/ }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({
      adults: 1,
      children: 0,
      infants: 0,
      cabin: 'business',
    });
  });

  it('summarises the party and cabin on the closed trigger', () => {
    render(
      <TravellersPicker
        value={{ adults: 2, children: 1, infants: 1, cabin: 'business' }}
        onChange={() => {}}
      />,
    );

    expect(screen.getByText('4 travellers')).toBeInTheDocument();
    expect(screen.getByText('Business · 2 adults, 1 child, 1 infant')).toBeInTheDocument();
  });
});
