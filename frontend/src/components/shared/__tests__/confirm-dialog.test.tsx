import * as React from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ConfirmDialog,
  type ConfirmDialogProps,
} from '@/components/shared/confirm-dialog';

type Props = Omit<ConfirmDialogProps, 'onConfirm'>;

function renderDialog(overrides: Partial<Props> = {}) {
  const onConfirm = vi.fn();
  const props: Props = {
    open: true,
    onOpenChange: () => {},
    title: 'Delete this?',
    description: 'This cannot be undone.',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep',
    ...overrides,
  };
  const view = render(<ConfirmDialog {...props} onConfirm={onConfirm} />);
  return {
    onConfirm,
    confirm: screen.getByRole('button', { name: /delete/i }),
    rerender: (next: Partial<Props>) =>
      view.rerender(
        <ConfirmDialog {...props} {...next} onConfirm={onConfirm} />,
      ),
  };
}

function withTimers(run: () => void) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    run();
  } finally {
    vi.useRealTimers();
  }
}

afterEach(cleanup);

describe('ConfirmDialog hold-to-confirm', () => {
  it('still confirms on a single click when requireHold is omitted', () => {
    const { onConfirm, confirm } = renderDialog();

    fireEvent.click(confirm);

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('ignores a plain click when requireHold is true', () => {
    withTimers(() => {
      const { onConfirm, confirm } = renderDialog({ requireHold: true });

      fireEvent.pointerDown(confirm);
      fireEvent.pointerUp(confirm);
      fireEvent.click(confirm);
      act(() => vi.advanceTimersByTime(1_000));

      expect(onConfirm).not.toHaveBeenCalled();
    });
  });

  it('confirms only after the hold duration elapses and shows the fill cue', () => {
    withTimers(() => {
      const { onConfirm, confirm } = renderDialog({
        requireHold: true,
        holdDurationMs: 900,
      });
      const fill = confirm.querySelector(
        '[aria-hidden="true"]',
      ) as HTMLElement | null;
      expect(fill).not.toBeNull();
      expect(fill!.style.clipPath).toBe('inset(0 100% 0 0)');

      fireEvent.pointerDown(confirm);
      expect(fill!.style.clipPath).toBe('inset(0 0 0 0)');

      act(() => vi.advanceTimersByTime(899));
      expect(onConfirm).not.toHaveBeenCalled();

      act(() => vi.advanceTimersByTime(1));
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  it('cancels an early pointer or keyboard release', () => {
    withTimers(() => {
      const { onConfirm, confirm } = renderDialog({ requireHold: true });

      fireEvent.pointerDown(confirm);
      act(() => vi.advanceTimersByTime(400));
      fireEvent.pointerLeave(confirm);
      act(() => vi.advanceTimersByTime(600));
      expect(onConfirm).not.toHaveBeenCalled();

      fireEvent.keyDown(confirm, { key: ' ' });
      act(() => vi.advanceTimersByTime(400));
      fireEvent.keyUp(confirm, { key: ' ' });
      act(() => vi.advanceTimersByTime(600));
      expect(onConfirm).not.toHaveBeenCalled();

      fireEvent.keyDown(confirm, { key: 'Enter' });
      act(() => vi.advanceTimersByTime(900));
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  it('resets an in-progress hold when the dialog closes', () => {
    withTimers(() => {
      const { onConfirm, confirm, rerender } = renderDialog({
        requireHold: true,
      });

      fireEvent.pointerDown(confirm);
      rerender({ open: false });
      act(() => vi.advanceTimersByTime(900));

      expect(onConfirm).not.toHaveBeenCalled();
    });
  });
});
