import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SortableList, arrayMove, type SortableReorderEvent } from '../sortable-list';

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

    expect(screen.getByRole('button', { name: 'Move Day 1 · Cairo up' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Move Day 1 · Cairo down' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor up' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor down' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Move Day 3 · Aswan up' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Move Day 3 · Aswan down' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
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
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor up' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Move Day 2 · Luxor down' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('keeps a focused step button focused when `disabled` flips mid-mutation', () => {
    const onReorder = vi.fn();
    const renderList = (disabled: boolean) => (
      <SortableList
        items={SAMPLE_DAYS}
        onReorder={onReorder}
        disabled={disabled}
        getItemLabel={(item) => item.title}
        renderItem={(item, { controls }) => (
          <div>
            <span>{item.title}</span>
            {controls}
          </div>
        )}
      />
    );

    const view = render(renderList(false));
    const moveUp = screen.getByRole('button', { name: 'Move Day 2 · Luxor up' });
    moveUp.focus();
    expect(document.activeElement).toBe(moveUp);

    view.rerender(renderList(true));

    // No native `disabled`, so focus never falls through to <body>.
    expect(document.activeElement).toBe(moveUp);
    expect(moveUp).not.toHaveAttribute('disabled');
    expect(moveUp).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(moveUp);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('keeps focus on the moved item after a step reorder', () => {
    function Harness() {
      const [items, setItems] = React.useState(SAMPLE_DAYS);
      return (
        <SortableList
          items={items}
          onReorder={(event: SortableReorderEvent) =>
            setItems((current) => arrayMove(current, event.fromIndex, event.toIndex))
          }
          getItemLabel={(item) => item.title}
          renderItem={(item, { controls }) => (
            <div>
              <span>{item.title}</span>
              {controls}
            </div>
          )}
        />
      );
    }

    render(<Harness />);
    const moveUp = screen.getByRole('button', { name: 'Move Day 2 · Luxor up' });
    moveUp.focus();
    fireEvent.click(moveUp);

    expect(document.activeElement).toBe(moveUp);
    // Luxor is now first, so its Up control is aria-disabled but still focused.
    expect(moveUp).toHaveAttribute('aria-disabled', 'true');
  });
});
