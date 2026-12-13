import * as React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { m } from 'motion/react';
import { MotionProvider } from '@/components/shared/motion-provider';

vi.mock('@/lib/theme/theme-context', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}));

vi.mock('sonner', () => ({
  Toaster: () => null,
}));

afterEach(cleanup);

describe('MotionProvider', () => {
  it('renders an m.div inside strict, async LazyMotion', async () => {
    await act(async () => {
      render(
        <MotionProvider>
          <m.div data-testid="motion-child">Animated</m.div>
        </MotionProvider>,
      );
    });

    expect(screen.getByTestId('motion-child')).toBeInTheDocument();
  });
});
