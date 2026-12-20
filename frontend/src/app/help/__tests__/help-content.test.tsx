import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { HelpContent } from '../help-content';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

class FakeIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds: readonly number[] = [];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

beforeAll(() => {
  globalThis.IntersectionObserver = FakeIntersectionObserver;
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/help');
});

describe('HelpContent', () => {
  it('starts with every section collapsed and toggles one on click', async () => {
    render(<HelpContent />);
    const trigger = screen.getByRole('button', { name: 'What is a hold?' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/When you start a flight or hotel booking/)).toBeNull();

    fireEvent.click(trigger);
    expect(await screen.findByText(/When you start a flight or hotel booking/)).toBeVisible();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(trigger);
    await waitFor(() =>
      expect(screen.queryByText(/When you start a flight or hotel booking/)).toBeNull(),
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('auto-opens search matches and keeps them open while searching', async () => {
    render(<HelpContent />);
    fireEvent.change(screen.getByLabelText('Search help'), { target: { value: 'currency' } });

    const trigger = await screen.findByRole('button', { name: 'Which currency is which?' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const body = await screen.findByText(/Flight and hotel prices, payments and refunds/);
    expect(body).toBeVisible();
    expect(screen.queryByRole('button', { name: 'What is a hold?' })).toBeNull();

    fireEvent.click(trigger);
    expect(body).toBeVisible();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens the target section when its topic link is clicked', async () => {
    render(<HelpContent />);
    fireEvent.click(screen.getByRole('link', { name: 'Editing an itinerary' }));
    expect(await screen.findByText(/Add days with a city, then add activities/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Editing an itinerary' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('opens the section named in the URL hash on load', async () => {
    window.history.replaceState(null, '', '/help#statuses');
    render(<HelpContent />);
    expect(await screen.findByText(/A booking can be Pending Payment/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Booking statuses' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('shows the no-results message for an unmatched query', async () => {
    render(<HelpContent />);
    fireEvent.change(screen.getByLabelText('Search help'), { target: { value: 'zzzz' } });
    const message = await screen.findByText(/No help topic matches/);
    expect(message).toBeVisible();
    expect(within(document.body).queryByRole('button', { name: 'What is a hold?' })).toBeNull();
  });
});
