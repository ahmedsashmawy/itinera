'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDays as CalendarDotsIcon,
  ChevronLeft as CaretLeftIcon,
  Eye as EyeIcon,
  Lock as LockIcon,
  Plus as PlusIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CitySelect } from '@/components/shared/reference-selects';
import { FieldError } from '@/components/shared/field-error';
import { SortableList, arrayMove, type SortableReorderEvent } from '@/components/shared/sortable-list';
import type { CityRow, CountryRow, CurrencyRow } from '@/lib/api/types';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import {
  addActivity,
  addBudget,
  addDay,
  addTransportCost,
  deleteActivity,
  deleteBudget,
  deleteDay,
  deleteTransportCost,
  getItinerary,
  removeActivityImage,
  reorderDays,
  updateActivity,
  updateBudget,
  updateDay,
  updateItinerary,
  updateTransportCost,
} from '../api';
import type {
  ActivityInput,
  BudgetInput,
  DayInput,
  Itinerary,
  TransportCostInput,
} from '../types';
import type { ItineraryMetaValues } from '../validation';
import { cityName as cityNameFor } from './city-group-timeline';
import { BudgetBreakdownPanel } from './budget-breakdown-panel';
import { EditorDayCard } from './editor-day-card';
import { EditorTransportPanel } from './editor-transport-panel';
import { FlightFinder } from './flight-finder';
import { HotelFinder } from './hotel-finder';
import { ItineraryMetaForm, UNSAVED_ITINERARY_MESSAGE } from './itinerary-meta-form';
import { LinkedBookingsPanel } from './linked-bookings-panel';

export const MAX_DAYS = 60;

/** One toast per handled conflict, regardless of which mutation triggered it. */
export const VERSION_CONFLICT_MESSAGE =
  'This itinerary changed in another tab. The latest version was loaded, so please review your edits.';
const SESSION_EXPIRED_MESSAGE = 'Your session expired. Please sign in again.';

type MutationOutcome =
  | { ok: true; itinerary: Itinerary }
  | { ok: false; reason: 'unauthorized' | 'conflict' };

/**
 * ITN-01 / 05 / 07 / 08 / 10 / 14 / 16 / 25 / 26: the single client island the
 * `/itineraries/[id]/edit` server shell mounts. Every mutation returns the full
 * computed itinerary, so state is replaced wholesale instead of patched by hand
 * — except activity images, whose endpoints return only the URL list.
 */
export function ItineraryEditor({
  initialItinerary,
  cities,
  countries,
  currencies,
}: {
  initialItinerary: Itinerary;
  cities: CityRow[];
  countries: CountryRow[];
  currencies: CurrencyRow[];
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const [itinerary, setItinerary] = React.useState(initialItinerary);
  const [inFlight, setInFlight] = React.useState<ReadonlySet<string>>(() => new Set<string>());
  const [newDayCity, setNewDayCity] = React.useState(
    initialItinerary.days.at(-1)?.cityId ?? '',
  );
  const [addingDay, setAddingDay] = React.useState(false);
  const [newDayError, setNewDayError] = React.useState<string | null>(null);
  const [switchingCurrency, setSwitchingCurrency] = React.useState(false);
  const [detailsDirty, setDetailsDirty] = React.useState(false);
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);

  const effectiveNewDayCity = newDayCity || itinerary.days.at(-1)?.cityId || '';

  // ITN-01: the details form owns RHF's dirty state. Guard every exit that can
  // leave it behind — reload, and any in-app link (header Back, form Cancel, nav).
  React.useEffect(() => {
    if (!detailsDirty) return;
    // Full navigations (reload, external link) cannot be intercepted in-app.
    // Modern browsers replace this text with their own generic prompt; keep the
    // same sentence for engines that honour it and treat the native dialog as
    // the deliberate fallback to the in-app confirm used for internal links.
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = UNSAVED_ITINERARY_MESSAGE;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [detailsDirty]);

  React.useEffect(() => {
    if (!detailsDirty) return;
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = event.target instanceof Element ? event.target.closest('a') : null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const destination = new URL(anchor.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        destination.pathname === window.location.pathname
      ) {
        return;
      }
      // Intercept the native navigation entirely and let the in-app dialog
      // decide: `window.confirm` is a last resort for full-page exits only.
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(`${destination.pathname}${destination.search}${destination.hash}`);
    };
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [detailsDirty]);

  const cityName = React.useCallback(
    (cityId: string) => cityNameFor(cities, cityId),
    [cities],
  );

  const refresh = React.useCallback(async () => {
    const fresh = await getItinerary(itinerary._id);
    setItinerary(fresh);
    return fresh;
  }, [itinerary._id]);

  const startAction = React.useCallback((key: string) => {
    setInFlight((current) => {
      if (current.has(key)) return current;
      const next = new Set(current);
      next.add(key);
      return next;
    });
  }, []);

  const finishAction = React.useCallback((key: string) => {
    setInFlight((current) => {
      if (!current.has(key)) return current;
      const next = new Set(current);
      next.delete(key);
      return next;
    });
  }, []);

  /** True only for controls that belong to an action currently in flight. */
  const isBusy = React.useCallback(
    (keyPrefix: string) => [...inFlight].some((key) => key.startsWith(keyPrefix)),
    [inFlight],
  );

  const requireSuccess = React.useCallback((outcome: MutationOutcome): Itinerary => {
    if (outcome.ok) return outcome.itinerary;
    // Handled paths are resolved, never re-thrown as a generic error, so the
    // clear message below is the only toast a conflict produces.
    if (outcome.reason === 'conflict') throw new Error(VERSION_CONFLICT_MESSAGE);
    throw new Error(SESSION_EXPIRED_MESSAGE);
  }, []);

  const runMutation = React.useCallback(
    async (mutation: () => Promise<Itinerary>, key: string): Promise<MutationOutcome> => {
      startAction(key);
      try {
        const updated = await mutation();
        setItinerary(updated);
        return { ok: true, itinerary: updated };
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          redirectToLogin();
          return { ok: false, reason: 'unauthorized' };
        }
        if (error instanceof ApiRequestError && error.code === 'VERSION_CONFLICT') {
          try {
            await refresh();
          } catch {
            router.refresh();
          }
          return { ok: false, reason: 'conflict' };
        }
        throw error;
      } finally {
        finishAction(key);
      }
    },
    [finishAction, redirectToLogin, refresh, router, startAction],
  );

  /** Adapter for child components whose handlers are typed `Promise<void>`. */
  const runVoidMutation = React.useCallback(
    async (mutation: () => Promise<Itinerary>, key: string): Promise<void> => {
      requireSuccess(await runMutation(mutation, key));
    },
    [requireSuccess, runMutation],
  );

  const saveDetails = async (values: ItineraryMetaValues) => {
    try {
      requireSuccess(await runMutation(() => updateItinerary(itinerary._id, values), 'details'));
      toast.success('Itinerary details saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the itinerary details.');
      // The form owns the dirty flag: a rejected save must keep it set so the
      // unsaved-changes guard survives a failed request.
      throw error;
    }
  };

  const addDayWithCity = async () => {
    // GEN-02: shown under the city picker. The day limit has its own note below.
    if (!effectiveNewDayCity) {
      setNewDayError('Choose the city for the new day.');
      return;
    }
    setNewDayError(null);
    if (itinerary.days.length >= MAX_DAYS) return;
    setAddingDay(true);
    try {
      requireSuccess(await runMutation(() => addDay(itinerary._id, { cityId: effectiveNewDayCity }), 'add-day'));
      toast.success('Day added');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not add the day.');
    } finally {
      setAddingDay(false);
    }
  };

  const handleReorder = async (event: SortableReorderEvent) => {
    const currentDays = [...itinerary.days].sort((a, b) => a.order - b.order);
    const activeDay = currentDays.find((day) => day._id === event.activeId);
    if (!activeDay || activeDay.order === event.newOrder) return;
    const fromIndex = currentDays.findIndex((day) => day._id === event.activeId);
    const toIndex = event.newOrder - 1;
    if (fromIndex === -1 || toIndex < 0 || toIndex >= currentDays.length || fromIndex === toIndex) {
      return;
    }
    const snapshot = itinerary;

    // Reorder locally first so the list responds immediately; the server
    // response replaces it on success and the snapshot restores it on failure.
    setItinerary((current) => {
      const days = [...current.days].sort((a, b) => a.order - b.order);
      const from = days.findIndex((day) => day._id === event.activeId);
      const to = event.newOrder - 1;
      if (from === -1 || to < 0 || to >= days.length || from === to) return current;
      return {
        ...current,
        days: arrayMove(days, from, to).map((day, index) => ({ ...day, order: index + 1 })),
      };
    });

    try {
      const outcome = await runMutation(
        () =>
          reorderDays(itinerary._id, {
            dayId: event.activeId,
            newOrder: event.newOrder,
            version: itinerary.version,
          }),
        `reorder:${event.activeId}`,
      );
      if (outcome.ok) {
        toast.success('Days reordered');
        return;
      }
      if (outcome.reason === 'conflict') {
        // refresh() already installed the fresh server state; rolling back
        // would replace it with the stale snapshot.
        toast.error(VERSION_CONFLICT_MESSAGE);
        return;
      }
      setItinerary(snapshot); // 401: leave with the pre-reorder order intact.
    } catch (error) {
      setItinerary(snapshot); // Roll back only genuine failures.
      toast.error(error instanceof Error ? error.message : 'Could not reorder the days.');
    }
  };

  const patchActivityImages = (activityId: string, images: string[]) => {
    setItinerary((current) => ({
      ...current,
      // Image upload/delete bumps the stored version on the backend; keep the
      // local copy in step so the next reorder is not a false 409.
      version: current.version + 1,
      days: current.days.map((day) => ({
        ...day,
        activities: day.activities.map((activity) =>
          activity._id === activityId ? { ...activity, images } : activity,
        ),
      })),
    }));
  };

  const sortedDays = React.useMemo(
    () => [...itinerary.days].sort((a, b) => a.order - b.order),
    [itinerary.days],
  );

  const changeDisplayCurrency = async (currency: string) => {
    if (currency === itinerary.totals.displayCurrency) return;
    setSwitchingCurrency(true);
    try {
      const updated = await getItinerary(itinerary._id, currency);
      setItinerary(updated);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      toast.error(
        error instanceof Error ? error.message : 'Could not switch the display currency.',
      );
    } finally {
      setSwitchingCurrency(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2 self-start">
          <Link href={`/itineraries/${itinerary._id}`}>
            <CaretLeftIcon data-icon="inline-start" aria-hidden="true" />
            Back to itinerary
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold text-foreground">
              Edit itinerary
            </h1>
            <p className="truncate text-sm text-muted-foreground">{itinerary.title}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={itinerary.visibility === 'public' ? 'default' : 'secondary'}>
              {itinerary.visibility === 'public' ? (
                <EyeIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <LockIcon className="size-3.5" aria-hidden="true" />
              )}
              {itinerary.visibility === 'public' ? 'Public' : 'Private'}
            </Badge>
            <Badge variant="outline">
              <CalendarDotsIcon className="size-3.5" aria-hidden="true" />
              {itinerary.days.length} {itinerary.days.length === 1 ? 'day' : 'days'}
            </Badge>
          </div>
        </div>
      </header>

      <section
        aria-labelledby="editor-details-heading"
        className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <h2 id="editor-details-heading" className="font-display text-lg font-semibold text-foreground">
          Details
        </h2>
        <ItineraryMetaForm
          key={`${itinerary.title}|${itinerary.startDate}|${itinerary.visibility}|${itinerary.countries.join(',')}`}
          mode="edit"
          countries={countries}
          initial={{
            title: itinerary.title,
            countries: itinerary.countries,
            startDate: itinerary.startDate,
            visibility: itinerary.visibility,
          }}
          onSubmit={saveDetails}
          onCancelHref={`/itineraries/${itinerary._id}`}
          onDirtyChange={setDetailsDirty}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-foreground">Days</h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {itinerary.days.length} / {MAX_DAYS}
            </span>
          </div>

          {sortedDays.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center">
              <p className="text-sm font-medium text-foreground">No days yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add the first day to start building the route.
              </p>
            </div>
          ) : (
            <SortableList
              items={sortedDays.map((day) => ({ id: day._id, day }))}
              onReorder={(event) => void handleReorder(event)}
              getItemLabel={(item) => `day ${item.day.order}`}
              listAriaLabel="Itinerary days"
              renderItem={(item, context) => (
                <EditorDayCard
                  day={item.day}
                  cities={cities}
                  currencies={currencies}
                  cityName={cityName}
                  controls={context.controls}
                  isDragging={context.isDragging}
                  busy={isBusy(`day:${item.day._id}:`)}
                  onSaveDay={(input: DayInput) =>
                    runVoidMutation(
                      () => updateDay(itinerary._id, item.day._id, input),
                      `day:${item.day._id}:save`,
                    )
                  }
                  onDeleteDay={() =>
                    runVoidMutation(
                      () => deleteDay(itinerary._id, item.day._id),
                      `day:${item.day._id}:delete`,
                    )
                  }
                  onAddActivity={(input: ActivityInput) =>
                    runVoidMutation(
                      () => addActivity(itinerary._id, item.day._id, input),
                      `day:${item.day._id}:activity:add`,
                    )
                  }
                  onUpdateActivity={(activityId: string, input: Partial<ActivityInput>) =>
                    runVoidMutation(
                      () => updateActivity(activityId, input),
                      `day:${item.day._id}:activity:${activityId}:update`,
                    )
                  }
                  onDeleteActivity={(activityId: string) =>
                    runVoidMutation(
                      () => deleteActivity(activityId),
                      `day:${item.day._id}:activity:${activityId}:delete`,
                    )
                  }
                  onUploadImage={patchActivityImages}
                  onDeleteImage={async (activityId: string, imageId: string) => {
                    const key = `day:${item.day._id}:activity:${activityId}:image-delete`;
                    startAction(key);
                    try {
                      const response = await removeActivityImage(activityId, imageId);
                      patchActivityImages(activityId, response.images);
                    } catch (error) {
                      if (error instanceof ApiRequestError && error.status === 401) {
                        redirectToLogin();
                        throw new Error(SESSION_EXPIRED_MESSAGE);
                      }
                      throw error;
                    } finally {
                      finishAction(key);
                    }
                  }}
                  onAddBudget={(input: BudgetInput) =>
                    runVoidMutation(
                      () => addBudget(itinerary._id, item.day._id, input),
                      `day:${item.day._id}:budget:add`,
                    )
                  }
                  onUpdateBudget={(budgetId: string, input: BudgetInput) =>
                    runVoidMutation(
                      () => updateBudget(budgetId, input),
                      `day:${item.day._id}:budget:${budgetId}:update`,
                    )
                  }
                  onDeleteBudget={(budgetId: string) =>
                    runVoidMutation(
                      () => deleteBudget(budgetId),
                      `day:${item.day._id}:budget:${budgetId}:delete`,
                    )
                  }
                />
              )}
            />
          )}

          <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-end">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Label htmlFor="new-day-city">Add a day in</Label>
              <CitySelect
                value={effectiveNewDayCity}
                onChange={(next) => {
                  setNewDayCity(next);
                  if (next) setNewDayError(null);
                }}
                initialCities={cities}
                ariaLabel="City for the new day"
                className="w-full"
                disabled={addingDay || itinerary.days.length >= MAX_DAYS}
              />
              <FieldError id="new-day-city-error" message={newDayError} />
            </div>
            <Button
              type="button"
              onClick={addDayWithCity}
              disabled={addingDay || itinerary.days.length >= MAX_DAYS}
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {addingDay ? 'Adding…' : 'Add day'}
            </Button>
          </div>
          {itinerary.days.length >= MAX_DAYS && (
            <p className="text-xs text-muted-foreground">
              This itinerary has reached the {MAX_DAYS}-day limit.
            </p>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
          <BudgetBreakdownPanel
            totals={itinerary.totals}
            currencies={currencies}
            onDisplayChange={changeDisplayCurrency}
            isSwitching={switchingCurrency}
          />
          <LinkedBookingsPanel itinerary={itinerary} onItineraryChange={setItinerary} />
        </aside>
      </div>

      <EditorTransportPanel
        transports={itinerary.transportCosts}
        days={sortedDays}
        cities={cities}
        currencies={currencies}
        busy={isBusy('transport:')}
        cityName={cityName}
        onAdd={(input: TransportCostInput) =>
          runVoidMutation(() => addTransportCost(itinerary._id, input), 'transport:add')
        }
        onUpdate={(transportId: string, input: TransportCostInput) =>
          runVoidMutation(
            () => updateTransportCost(transportId, input),
            `transport:${transportId}:update`,
          )
        }
        onDelete={(transportId: string) =>
          runVoidMutation(() => deleteTransportCost(transportId), `transport:${transportId}:delete`)
        }
      />

      <HotelFinder
        itineraryId={itinerary._id}
        groups={itinerary.cityGroups}
        cityName={cityName}
      />

      <FlightFinder
        itineraryId={itinerary._id}
        hasDays={itinerary.days.length > 0}
        defaultDate={itinerary.startDate}
      />

      <ConfirmDialog
        open={pendingHref !== null}
        onOpenChange={(open) => {
          if (!open) setPendingHref(null);
        }}
        title="Unsaved itinerary details"
        description={UNSAVED_ITINERARY_MESSAGE}
        confirmLabel="Leave without saving"
        cancelLabel="Keep editing"
        onConfirm={() => {
          const href = pendingHref;
          setPendingHref(null);
          if (href) router.push(href);
        }}
      />
    </div>
  );
}
