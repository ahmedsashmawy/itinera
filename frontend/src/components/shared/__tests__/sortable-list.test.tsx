import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SortableList } from '../sortable-list';

afterEach(() => {
  cleanup();
});

const SAMPLE_DAYS = [
  { id: 'd1', title: 'Day 1 · Cairo' },
  { id: 'd2', title: 'Day 2 · Luxor' },
  { id: 'd3', title: 'Day 3 · Aswan' },
];

describe('SortableList (ITN-08)', () => {
  it('disables out-of-bounds Move Up / Move Down buttons at boundaries', () => {
    const onReorder = vi.fn();
    render(
      <SortableList
        items={SAMPLE_DAYS}
        onReorder={onReorder}
        getItemLabel={(item) => item.title}
        listAriaLabel="Itinerary days"
        renderItem={(item, { controls }) => (
          <div className="flex items-center justify-between">
            <span>{item.title}</span>
            {controls}
          </div>
        )}
      />,
    );

    expect(screen.getByRole('button', { name: 'Move Day 1 · Cairo up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Day 1 · Cairo down' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor up' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor down' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move Day 3 · Aswan up' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move Day 3 · Aswan down' })).toBeDisabled();
  });

  it('emits 1-based newOrder metadata when clicking Move Up and Move Down', () => {
    const onReorder = vi.fn();
    render(
      <SortableList
        items={SAMPLE_DAYS}
        onReorder={onReorder}
        getItemLabel={(item) => item.title}
        renderItem={(item, { controls }) => (
          <div>
            <span>{item.title}</span>
            {controls}
          </div>
        )}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move Day 2 · Luxor up' }));
    expect(onReorder).toHaveBeenNthCalledWith(1, {
      activeId: 'd2',
      overId: 'd1',
      fromIndex: 1,
      toIndex: 0,
      newOrder: 1,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Move Day 2 · Luxor down' }));
    expect(onReorder).toHaveBeenNthCalledWith(2, {
      activeId: 'd2',
      overId: 'd3',
      fromIndex: 1,
      toIndex: 2,
      newOrder: 3,
    });
  });

  it('disables drag handles and step buttons when disabled prop is true', () => {
    render(
      <SortableList
        items={SAMPLE_DAYS}
        onReorder={vi.fn()}
        disabled
        getItemLabel={(item) => item.title}
        renderItem={(item, { controls }) => (
          <div>
            <span>{item.title}</span>
            {controls}
          </div>
        )}
      />,
    );

    expect(screen.getByRole('button', { name: 'Drag to reorder Day 2 · Luxor' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor down' })).toBeDisabled();
  });
});
