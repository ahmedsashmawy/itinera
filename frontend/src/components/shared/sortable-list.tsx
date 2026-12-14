'use client';

import * as React from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown as ArrowDownIcon,
  ArrowUp as ArrowUpIcon,
  GripVertical as DotsSixVerticalIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export { arrayMove };

export interface SortableReorderEvent {
  activeId: string;
  overId: string;
  fromIndex: number;
  toIndex: number;
  /** 1-based target order matching `PATCH /api/itineraries/:id/days/reorder` (`ITN-08`). */
  newOrder: number;
}

export interface SortableRenderContext {
  index: number;
  isDragging: boolean;
  /** Ready-to-mount toolbar containing the drag handle + keyboard Up/Down buttons. */
  controls: React.ReactNode;
}

export interface SortableListProps<T extends { id: string }> {
  items: T[];
  onReorder: (event: SortableReorderEvent) => void;
  renderItem: (item: T, context: SortableRenderContext) => React.ReactNode;
  getItemLabel?: (item: T, index: number) => string;
  disabled?: boolean;
  listAriaLabel?: string;
  className?: string;
  itemClassName?: string;
}

interface SortableRowProps<T extends { id: string }> {
  item: T;
  index: number;
  total: number;
  label: string;
  disabled: boolean;
  className?: string;
  onMoveStep: (delta: -1 | 1) => void;
  renderItem: SortableListProps<T>['renderItem'];
}

function SortableRow<T extends { id: string }>({
  item,
  index,
  total,
  label,
  disabled,
  className,
  onMoveStep,
  renderItem,
}: SortableRowProps<T>) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    // Disable CSS transitions while the pointer owns the element so tracking stays 1:1.
    transition: isDragging ? undefined : transition,
  };

  const controls = (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label={`Drag to reorder ${label}`}
        className="relative inline-flex size-9 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing disabled:pointer-events-none disabled:opacity-45 before:absolute before:-inset-1 before:content-['']"
      >
        <DotsSixVerticalIcon aria-hidden="true" className="size-4" />
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="relative size-9 aria-disabled:pointer-events-none aria-disabled:opacity-45 before:absolute before:-inset-1 before:content-['']"
        // Keep the focused button focusable while a mutation is in flight.
        // Toggling the native `disabled` attribute would drop focus to <body>.
        aria-disabled={disabled || index === 0}
        aria-label={`Move ${label} up`}
        onClick={() => {
          if (disabled || index === 0) return;
          onMoveStep(-1);
        }}
      >
        <ArrowUpIcon aria-hidden="true" className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="relative size-9 aria-disabled:pointer-events-none aria-disabled:opacity-45 before:absolute before:-inset-1 before:content-['']"
        aria-disabled={disabled || index === total - 1}
        aria-label={`Move ${label} down`}
        onClick={() => {
          if (disabled || index === total - 1) return;
          onMoveStep(1);
        }}
      >
        <ArrowDownIcon aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn('relative list-none', isDragging && 'z-20 shadow-[var(--shadow-lift)]', className)}
    >
      {renderItem(item, { index, isDragging, controls })}
    </li>
  );
}

/**
 * Accessible `@dnd-kit/core` + `@dnd-kit/sortable` vertical list with built-in
 * pointer/touch/keyboard dragging plus explicit Move Up / Move Down buttons (`ITN-08`).
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  getItemLabel,
  disabled = false,
  listAriaLabel = 'Reorderable list',
  className,
  itemClassName,
}: SortableListProps<T>) {
  const dndId = React.useId();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const labelFor = (id: unknown) => {
    const idx = items.findIndex((item) => item.id === String(id));
    if (idx === -1) return `item ${String(id)}`;
    return getItemLabel ? getItemLabel(items[idx], idx) : `item ${idx + 1}`;
  };

  const positionFor = (id: unknown) => {
    const idx = items.findIndex((item) => item.id === String(id));
    return idx === -1 ? undefined : idx + 1;
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const fromIndex = items.findIndex((item) => item.id === String(active.id));
    const toIndex = items.findIndex((item) => item.id === String(over.id));
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

    onReorder({
      activeId: String(active.id),
      overId: String(over.id),
      fromIndex,
      toIndex,
      newOrder: toIndex + 1,
    });
  };

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => {
            const pos = positionFor(active.id);
            return `Picked up ${labelFor(active.id)}${pos ? ` at position ${pos} of ${items.length}` : ''}.`;
          },
          onDragOver: ({ active, over }) => {
            if (!over) return undefined;
            const pos = positionFor(over.id);
            return `${labelFor(active.id)} moved over position ${pos ?? '?'} of ${items.length}.`;
          },
          onDragEnd: ({ active, over }) => {
            if (!over) return `${labelFor(active.id)} dropped.`;
            const pos = positionFor(over.id);
            return `${labelFor(active.id)} placed at position ${pos ?? '?'} of ${items.length}.`;
          },
          onDragCancel: ({ active }) => `Dragging cancelled for ${labelFor(active.id)}.`,
        },
      }}
    >
      <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <ul aria-label={listAriaLabel} className={cn('flex flex-col gap-3', className)}>
          {items.map((item, index) => {
            const label = getItemLabel ? getItemLabel(item, index) : `item ${index + 1}`;
            return (
              <SortableRow
                key={item.id}
                item={item}
                index={index}
                total={items.length}
                label={label}
                disabled={disabled}
                className={itemClassName}
                onMoveStep={(delta) => {
                  const targetIndex = index + delta;
                  const targetItem = items[targetIndex];
                  if (!targetItem) return;
                  onReorder({
                    activeId: item.id,
                    overId: targetItem.id,
                    fromIndex: index,
                    toIndex: targetIndex,
                    newOrder: targetIndex + 1,
                  });
                }}
                renderItem={renderItem}
              />
            );
          })}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
