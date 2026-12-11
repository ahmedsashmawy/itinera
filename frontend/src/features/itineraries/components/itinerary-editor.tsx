'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDotsIcon,
  CaretLeftIcon,
  EyeIcon,
  LockIcon,
  PlusIcon,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { CitySelect } from '@/components/shared/reference-selects';
import { FieldError } from '@/components/shared/field-error';
import { SortableList } from '@/components/shared/sortable-list';
import type { AirportRow, CityRow, CountryRow, CurrencyRow } from '@/lib/api/types';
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
import { ItineraryMetaForm } from './itinerary-meta-form';
import { LinkedBookingsPanel } from './linked-bookings-panel';

export const MAX_DAYS = 60;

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
  airports,
}: {
  initialItinerary: Itinerary;
  cities: CityRow[];
  countries: CountryRow[];
  currencies: CurrencyRow[];
  airports: AirportRow[];
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const [itinerary, setItinerary] = React.useState(initialItinerary);
  const [busy, setBusy] = React.useState(false);
  const [newDayCity, setNewDayCity] = React.useState(
    initialItinerary.days.at(-1)?.cityId ?? '',
  );
  const [addingDay, setAddingDay] = React.useState(false);
  const [newDayError, setNewDayError] = React.useState<string | null>(null);
  const [switchingCurrency, setSwitchingCurrency] = React.useState(false);

  const effectiveNewDayCity = newDayCity || itinerary.days.at(-1)?.cityId || '';

  const cityName = React.useCallback(
    (cityId: string) => cityNameFor(cities, cityId),
    [cities],
  );

  const refresh = React.useCallback(async () => {
    const fresh = await getItinerary(itinerary._id);
    setItinerary(fresh);
    return fresh;
  }, [itinerary._id]);

  const runMutation = React.useCallback(
    async (mutation: () => Promise<Itinerary>) => {
      setBusy(true);
      try {
        const updated = await mutation();
        setItinerary(updated);
        return updated;
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          redirectToLogin();
          return null;
        }
        if (error instanceof ApiRequestError && error.code === 'VERSION_CONFLICT') {
          toast.error('This itinerary changed in another tab. Loading the latest version.');
          try {
            await refresh();
          } catch {
            router.refresh();
          }
          return null;
        }
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [redirectToLogin, refresh, router],
  );

  const saveDetails = async (values: ItineraryMetaValues) => {
    const updated = await runMutation(() => updateItinerary(itinerary._id, values));
    if (!updated) return;
    toast.success('Itinerary details saved');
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
      const updated = await runMutation(() =>
        addDay(itinerary._id, { cityId: effectiveNewDayCity }),
      );
      if (!updated) return;
      toast.success('Day added');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not add the day.');
    } finally {
      setAddingDay(false);
    }
  };

  const handleReorder = async (event: { activeId: string; newOrder: number }) => {
    if (event.newOrder === itinerary.days.find((day) => day._id === event.activeId)?.order) {
      return;
    }
    try {
      const updated = await runMutation(() =>
        reorderDays(itinerary._id, {
          dayId: event.activeId,
          newOrder: event.newOrder,
          version: itinerary.version,
        }),
      );
      if (!updated) return;
      toast.success('Days reordered');
    } catch (error) {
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
              disabled={busy}
              renderItem={(item, context) => (
                <EditorDayCard
                  day={item.day}
                  cities={cities}
                  currencies={currencies}
                  cityName={cityName}
                  controls={context.controls}
                  isDragging={context.isDragging}
                  busy={busy}
                  onSaveDay={(input: DayInput) =>
                    runMutation(() => updateDay(itinerary._id, item.day._id, input)).then(
                      (result) => {
                        if (!result) throw new Error('The day could not be saved.');
                      },
                    )
                  }
                  onDeleteDay={() =>
                    runMutation(() => deleteDay(itinerary._id, item.day._id)).then((result) => {
                      if (!result) throw new Error('The day could not be deleted.');
                    })
                  }
                  onAddActivity={(input: ActivityInput) =>
                    runMutation(() => addActivity(itinerary._id, item.day._id, input)).then(
                      (result) => {
                        if (!result) throw new Error('The activity could not be added.');
                      },
                    )
                  }
                  onUpdateActivity={(activityId: string, input: Partial<ActivityInput>) =>
                    runMutation(() => updateActivity(activityId, input)).then((result) => {
                      if (!result) throw new Error('The activity could not be saved.');
                    })
                  }
                  onDeleteActivity={(activityId: string) =>
                    runMutation(() => deleteActivity(activityId)).then((result) => {
                      if (!result) throw new Error('The activity could not be deleted.');
                    })
                  }
                  onUploadImage={patchActivityImages}
                  onDeleteImage={async (activityId: string, imageId: string) => {
                    const response = await removeActivityImage(activityId, imageId);
                    patchActivityImages(activityId, response.images);
                  }}
                  onAddBudget={(input: BudgetInput) =>
                    runMutation(() => addBudget(itinerary._id, item.day._id, input)).then(
                      (result) => {
                        if (!result) throw new Error('The budget line could not be added.');
                      },
                    )
                  }
                  onUpdateBudget={(budgetId: string, input: BudgetInput) =>
                    runMutation(() => updateBudget(budgetId, input)).then((result) => {
                      if (!result) throw new Error('The budget line could not be saved.');
                    })
                  }
                  onDeleteBudget={(budgetId: string) =>
                    runMutation(() => deleteBudget(budgetId)).then((result) => {
                      if (!result) throw new Error('The budget line could not be deleted.');
                    })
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
                disabled={busy || addingDay || itinerary.days.length >= MAX_DAYS}
              />
              <FieldError id="new-day-city-error" message={newDayError} />
            </div>
            <Button
              type="button"
              onClick={addDayWithCity}
              disabled={busy || addingDay || itinerary.days.length >= MAX_DAYS}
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
        busy={busy}
        cityName={cityName}
        onAdd={(input: TransportCostInput) =>
          runMutation(() => addTransportCost(itinerary._id, input)).then((result) => {
            if (!result) throw new Error('The transport cost could not be added.');
          })
        }
        onUpdate={(transportId: string, input: TransportCostInput) =>
          runMutation(() => updateTransportCost(transportId, input)).then((result) => {
            if (!result) throw new Error('The transport cost could not be saved.');
          })
        }
        onDelete={(transportId: string) =>
          runMutation(() => deleteTransportCost(transportId)).then((result) => {
            if (!result) throw new Error('The transport cost could not be deleted.');
          })
        }
      />

      <HotelFinder
        itineraryId={itinerary._id}
        groups={itinerary.cityGroups}
        cityName={cityName}
      />

      <FlightFinder
        itineraryId={itinerary._id}
        airports={airports}
        hasDays={itinerary.days.length > 0}
        defaultDate={itinerary.startDate}
      />
    </div>
  );
}
