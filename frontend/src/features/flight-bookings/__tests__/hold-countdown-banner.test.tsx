import { act, cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/shared/motion-primitives', async () => {
  const React = await import('react');
  return {
    AnimatedCountdown: ({ secondsRemaining }: { secondsRemaining: number }) =>
      React.createElement('span', { 'data-testid': 'countdown' }, String(secondsRemaining)),
    AnimatedMoney: ({ amountMinor }: { amountMinor: number }) =>
      React.createElement('span', { 'data-testid': 'money' }, String(amountMinor)),
  };
});

import { HoldCountdownBanner } from '../hold-countdown-banner';

const NOW = new Date('2026-12-08T10:00:00.000Z');

describe('HoldCountdownBanner (FLT-22)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('counts down and reports expiry exactly once', () => {
    const onExpired = vi.fn();
    render(
      <HoldCountdownBanner
        holdExpiresAt="2026-12-08T10:00:02.000Z"
        totalMinor={123_400}
        recoveryHref="/flights?departureAirportId=CAI"
        onExpired={onExpired}
      />,
    );

    expect(screen.getByText('Seats held for you')).toBeInTheDocument();
    expect(screen.getByTestId('countdown')).toHaveTextContent('2');
    expect(screen.getByTestId('money')).toHaveTextContent('123400');
    expect(onExpired).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3_000);
    });

    expect(screen.getByText('Hold expired')).toBeInTheDocument();
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Search again' })).toHaveAttribute(
      'href',
      '/flights?departureAirportId=CAI',
    );

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('starts already expired when the hold has run out', () => {
    const onExpired = vi.fn();
    render(
      <HoldCountdownBanner
        holdExpiresAt="2026-12-08T09:59:00.000Z"
        totalMinor={0}
        recoveryHref="/flights"
        onExpired={onExpired}
      />,
    );

    expect(screen.getByText('Hold expired')).toBeInTheDocument();
    expect(screen.queryByTestId('countdown')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Search again' })).toHaveAttribute('href', '/flights');
  });
});
