import * as React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import {
  ItineraryEditor,
  VERSION_CONFLICT_MESSAGE,
} from '../components/itinerary-editor';
import type { Itinerary, ItineraryDay } from '../types';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const apiMock = vi.hoisted(() => ({
  getItinerary: vi.fn(),
  reorderDays: vi.fn(),
  updateItinerary: vi.fn(),
  addDay: vi.fn(),
  updateDay: vi.fn(),
  deleteDay: vi.fn(),
  addActivity: vi.fn(),
  updateActivity: vi.fn(),
  deleteActivity: vi.fn(),
  addBudget: vi.fn(),
  updateBudget: vi.fn(),
  deleteBudget: vi.fn(),
  addTransportCost: vi.fn(),
  updateTransportCost: vi.fn(),
  deleteTransportCost: vi.fn(),
  removeActivityImage: vi.fn(),
}));
const routerMock = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
const authMock = vi.hoisted(() => ({ redirectToLogin: vi.fn() }));

type ConfirmProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
};
const confirmMock = vi.hoisted(() => ({ last: null as ConfirmProps | null }));

vi.mock('@/components/shared/confirm-dialog', () => ({
  ConfirmDialog: (props: ConfirmProps) => {
    confirmMock.last = props;
    return props.open ? (
      <button type="button" onClick={() => props.onConfirm()}>
        Leave without saving
      </button>
    ) : null;
  },
}));
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));
vi.mock('../api', () => apiMock);
vi.mock('next/link', () => ({
  default: ({ children, ...props }: { children: React.ReactNode; href: string }) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock('@/components/shared/reference-selects', () => ({
  CitySelect: ({ ariaLabel }: { ariaLabel: string }) => <span>{ariaLabel}</span>,
}));
vi.mock('@/components/shared/field-error', () => ({
  FieldError: () => null,
}));
vi.mock('../components/budget-breakdown-panel', () => ({
  BudgetBreakdownPanel: () => <div>Budget</div>,
}));
vi.mock('../components/editor-transport-panel', () => ({
  EditorTransportPanel: () => <div>Transport</div>,
}));
vi.mock('../components/flight-finder', () => ({ FlightFinder: () => <div>Flights</div> }));
vi.mock('../components/hotel-finder', () => ({ HotelFinder: () => <div>Hotels</div> }));
vi.mock('../components/itinerary-meta-form', () => ({
  UNSAVED_ITINERARY_MESSAGE: 'You have unsaved itinerary details. Leave without saving?',
  ItineraryMetaForm: ({
    onDirtyChange,
  }: {
    onDirtyChange?: (dirty: boolean) => void;
  }) => (
    <div>
      Details
      <button type="button" onClick={() => onDirtyChange?.(true)}>
        Mark details dirty
      </button>
    </div>
  ),
}));
vi.mock('../components/linked-bookings-panel', () => ({
  LinkedBookingsPanel: () => <div>Bookings</div>,
}));
// A lightweight stand-in that exposes the parent's per-card `busy` value and
// gives us a mutation trigger, mirroring the real card's toast-on-reject contract.
vi.mock('../components/editor-day-card', () => ({
  EditorDayCard: ({
    day,
    busy,
    controls,
    onSaveDay,
  }: {
    day: { _id: string; order: number };
    busy: boolean;
    controls: React.ReactNode;
    onSaveDay: (input: { cityId: string }) => Promise<void>;
  }) => (
    <div data-testid={`card-${day._id}`} data-busy={String(busy)}>
      <span>{controls}</span>
      <span>{`Day ${day.order}`}</span>
      <button
        type="button"
        onClick={() => {
          void onSaveDay({ cityId: 'cairo' }).catch((error: Error) => {
            toastMock.error(error.message);
          });
        }}
      >
        {`Save ${day._id}`}
      </button>
    </div>
  ),
}));

function makeDay(id: string, order: number): ItineraryDay {
  return {
    _id: id,
    order,
    cityId: 'cairo',
    activities: [],
    budgets: [],
    linkedBookings: [],
    dayDate: `2027-01-0${order}`,
  } as unknown as ItineraryDay;
}

function makeItinerary(): Itinerary {
  return {
    _id: 'itn-1',
    title: 'Trip',
    countries: ['EG'],
    startDate: '2027-01-01',
    visibility: 'private',
    version: 3,
    days: [makeDay('day-1', 1), makeDay('day-2', 2), makeDay('day-3', 3)],
    transportCosts: [],
    cityGroups: [],
    totals: { displayCurrency: 'USD' },
    isHidden: false,
  } as unknown as Itinerary;
}

function renderEditor() {
  return render(
    <ItineraryEditor
      initialItinerary={makeItinerary()}
      cities={[]}
      countries={[]}
      currencies={[]}
    />,
  );
}

function cardOrder(): (string | null)[] {
  return Array.from(document.querySelectorAll('[data-testid^="card-"]')).map((node) =>
    node.getAttribute('data-testid'),
  );
}

const conflictError = () =>
  new ApiRequestError({
    statusCode: 409,
    error: 'VERSION_CONFLICT',
    message: 'stale version',
  });

beforeEach(() => {
  vi.clearAllMocks();
  confirmMock.last = null;
  apiMock.getItinerary.mockResolvedValue(makeItinerary());
});

afterEach(() => {
  cleanup();
});

describe('ItineraryEditor in-flight tracking and reorder', () => {
  it('freezes only the day that is mutating, not unrelated controls', async () => {
    let finishSave: (value: Itinerary) => void = () => {};
    apiMock.updateDay.mockImplementation(
      () => new Promise<Itinerary>((resolve) => { finishSave = resolve; }),
    );
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Save day-1' }));

    await waitFor(() => {
      expect(screen.getByTestId('card-day-1')).toHaveAttribute('data-busy', 'true');
    });
    expect(screen.getByTestId('card-day-2')).toHaveAttribute('data-busy', 'false');
    expect(screen.getByRole('button', { name: 'Add day' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /move day 2 up/i })).toHaveAttribute(
      'aria-disabled',
      'false',
    );

    await act(async () => {
      finishSave(makeItinerary());
    });
    await waitFor(() => {
      expect(screen.getByTestId('card-day-1')).toHaveAttribute('data-busy', 'false');
    });
  });

  it('reorders optimistically and rolls back on a genuine failure', async () => {
    let failReorder: (error: Error) => void = () => {};
    apiMock.reorderDays.mockImplementation(
      () => new Promise<Itinerary>((_resolve, reject) => { failReorder = reject; }),
    );
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: /move day 2 up/i }));

    await waitFor(() => {
      expect(cardOrder()).toEqual(['card-day-2', 'card-day-1', 'card-day-3']);
    });
    expect(apiMock.reorderDays).toHaveBeenCalledWith('itn-1', {
      dayId: 'day-2',
      newOrder: 1,
      version: 3,
    });

    await act(async () => {
      failReorder(new Error('Network down'));
    });
    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith('Network down');
    });
    expect(cardOrder()).toEqual(['card-day-1', 'card-day-2', 'card-day-3']);
  });

  it('shows one clear toast on a reorder version conflict and keeps the fresh state', async () => {
    apiMock.reorderDays.mockRejectedValue(conflictError());
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: /move day 2 up/i }));

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledTimes(1);
    });
    expect(toastMock.error).toHaveBeenCalledWith(VERSION_CONFLICT_MESSAGE);
    expect(toastMock.error).not.toHaveBeenCalledWith('Could not reorder the days.');
    expect(apiMock.getItinerary).toHaveBeenCalledWith('itn-1');
    // The refreshed itinerary (not the stale optimistic snapshot) is rendered.
    expect(cardOrder()).toEqual(['card-day-1', 'card-day-2', 'card-day-3']);
  });

  it('shows one clear toast when a day save hits a version conflict', async () => {
    apiMock.updateDay.mockRejectedValue(conflictError());
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Save day-1' }));

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledTimes(1);
    });
    expect(toastMock.error).toHaveBeenCalledWith(VERSION_CONFLICT_MESSAGE);
    expect(toastMock.error).not.toHaveBeenCalledWith('The day could not be saved.');
  });
});

describe('ItineraryEditor unsaved-details guard', () => {
  it('opens ConfirmDialog before an internal link leaves dirty details and navigates on confirm', () => {
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Mark details dirty' }));

    const back = screen.getByRole('link', { name: /back to itinerary/i });
    const declined = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      back.dispatchEvent(declined);
    });
    expect(declined.defaultPrevented).toBe(true);
    expect(confirmMock.last?.open).toBe(true);
    expect(confirmMock.last?.confirmLabel).toBe('Leave without saving');
    expect(confirmMock.last?.description).toBe(
      'You have unsaved itinerary details. Leave without saving?',
    );
    expect(routerMock.push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
    expect(routerMock.push).toHaveBeenCalledWith('/itineraries/itn-1');
    expect(confirmMock.last?.open).toBe(false);
  });

  it('does not interrupt navigation when the details form is clean', () => {
    renderEditor();

    const back = screen.getByRole('link', { name: /back to itinerary/i });
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    back.dispatchEvent(event);

    expect(confirmMock.last?.open).not.toBe(true);
    expect(event.defaultPrevented).toBe(false);
    expect(routerMock.push).not.toHaveBeenCalled();
  });
});
