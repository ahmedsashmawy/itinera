'use client';

import * as React from 'react';
import {
  Clock as ClockIcon,
  CircleDollarSign as CurrencyCircleDollarIcon,
  MapPin as MapPinIcon,
  Pencil as PencilSimpleIcon,
  Plus as PlusIcon,
  Trash2 as TrashIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FieldError } from '@/components/shared/field-error';
import { AnimatedList, AnimatedListItem } from '@/components/shared/motion-primitives';
import { CitySelect, CurrencySelect } from '@/components/shared/reference-selects';
import { KiboImageZoom, type KiboGalleryImage } from '@/components/kibo/image-zoom';
import { ImageUploadField } from '@/features/media/image-upload-field';
import type { CityRow, CurrencyRow } from '@/lib/api/types';
import { formatMoney, PLATFORM_CURRENCY, toMinorUnits } from '@/lib/format/money';
import { normalizeMediaUrlWithFallback as normalizeUploadUrl } from '@/lib/format/media';
import { cn } from '@/lib/utils';
import { formatCalendarDate } from '../dates';
import type { Activity, ActivityInput, BudgetInput, BudgetEntry, ItineraryDay } from '../types';
import { BUDGET_CATEGORIES, BUDGET_CATEGORY_LABELS } from '../types';
import { EditorActivityDialog } from './editor-activity-dialog';
import { EditorBudgetRow } from './editor-budget-row';
import {
  budgetSchema,
  fieldMessages,
  type ActivityValues,
  type FieldMessages,
} from '../editor-validation';

function toActivityInput(values: ActivityValues): ActivityInput {
  const input: ActivityInput = {
    name: values.name.trim(),
    description: values.description.trim(),
  };
  if (values.time) input.time = values.time;
  if (values.cost) {
    const currency = (values.currency ?? '').toUpperCase();
    input.costMinor = toMinorUnits(Number(values.cost), currency);
    input.currency = currency;
  }
  return input;
}

/** ITN-12: the backend removes a stored activity image by its URL filename. */
export function imageFilename(url: string): string {
  try {
    const segments = new URL(url, 'http://localhost').pathname.split('/').filter(Boolean);
    return segments[segments.length - 1] ?? url;
  } catch {
    return url;
  }
}

function activityImages(activity: Activity): KiboGalleryImage[] {
  return (activity.images ?? []).map((src, index) => ({
    src: normalizeUploadUrl(src),
    alt: `${activity.name} photo ${index + 1}`,
  }));
}

export function EditorDayCard({
  day,
  cities,
  currencies,
  cityName,
  controls,
  isDragging,
  busy,
  onSaveDay,
  onDeleteDay,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
  onUploadImage,
  onDeleteImage,
  onAddBudget,
  onUpdateBudget,
  onDeleteBudget,
}: {
  day: ItineraryDay;
  cities: CityRow[];
  currencies: CurrencyRow[];
  cityName: (cityId: string) => string;
  controls: React.ReactNode;
  isDragging: boolean;
  busy: boolean;
  onSaveDay: (input: { cityId: string; notes?: string }) => Promise<void>;
  onDeleteDay: () => Promise<void>;
  onAddActivity: (input: ActivityInput) => Promise<void>;
  onUpdateActivity: (activityId: string, input: Partial<ActivityInput>) => Promise<void>;
  onDeleteActivity: (activityId: string) => Promise<void>;
  onUploadImage: (activityId: string, images: string[]) => void;
  onDeleteImage: (activityId: string, imageId: string) => Promise<void>;
  onAddBudget: (input: BudgetInput) => Promise<void>;
  onUpdateBudget: (budgetId: string, input: BudgetInput) => Promise<void>;
  onDeleteBudget: (budgetId: string) => Promise<void>;
}) {
  const daySignature = `${day.cityId}\u0000${day.notes ?? ''}`;
  const [draft, setDraft] = React.useState({
    signature: daySignature,
    cityId: day.cityId,
    notes: day.notes ?? '',
  });
  // The server recomputes the day after every mutation; refresh the draft only
  // when the stored city or notes actually changed, never on activity edits.
  if (draft.signature !== daySignature) {
    setDraft({ signature: daySignature, cityId: day.cityId, notes: day.notes ?? '' });
  }
  const { cityId, notes } = draft;
  const setCityId = (next: string) => setDraft((current) => ({ ...current, cityId: next }));
  const setNotes = (next: string) => setDraft((current) => ({ ...current, notes: next }));

  const [savingDay, setSavingDay] = React.useState(false);
  const [confirmDeleteDay, setConfirmDeleteDay] = React.useState(false);
  const [activityDialogOpen, setActivityDialogOpen] = React.useState(false);
  const [editingActivity, setEditingActivity] = React.useState<Activity | null>(null);
  const [deleteActivityId, setDeleteActivityId] = React.useState<string | null>(null);
  const [deleteImage, setDeleteImage] = React.useState<{
    activityId: string;
    imageId: string;
  } | null>(null);
  const [budgetCategory, setBudgetCategory] = React.useState<string>('food');
  const [budgetAmount, setBudgetAmount] = React.useState('');
  const [budgetCurrency, setBudgetCurrency] = React.useState(PLATFORM_CURRENCY);
  const [savingBudget, setSavingBudget] = React.useState(false);
  const [budgetErrors, setBudgetErrors] = React.useState<
    FieldMessages<'category' | 'amount' | 'currency'>
  >({});
  const budgetIdBase = `day-${day._id}-budget`;

  const dirty = cityId !== day.cityId || (day.notes ?? '') !== notes;
  const dayLabel = `day ${day.order}`;

  const saveDay = async () => {
    if (!dirty) return;
    setSavingDay(true);
    try {
      const trimmed = notes.trim();
      // Send `notes` even when empty: the backend only clears the stored note
      // when the field is present, so omitting it made clearing impossible.
      await onSaveDay({ cityId, notes: trimmed });
      toast.success(`Day ${day.order} saved`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the day.');
    } finally {
      setSavingDay(false);
    }
  };

  const submitActivity = async (values: ActivityValues) => {
    const input = toActivityInput(values);
    if (editingActivity) {
      await onUpdateActivity(editingActivity._id, input);
      toast.success('Activity updated');
    } else {
      await onAddActivity(input);
      toast.success('Activity added');
    }
    setActivityDialogOpen(false);
    setEditingActivity(null);
  };

  const submitBudget = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = budgetSchema.safeParse({
      category: budgetCategory,
      amount: budgetAmount,
      currency: budgetCurrency,
    });
    if (!parsed.success) {
      setBudgetErrors(fieldMessages(parsed.error));
      return;
    }
    setBudgetErrors({});
    setSavingBudget(true);
    try {
      await onAddBudget({
        category: parsed.data.category,
        amountMinor: toMinorUnits(Number(parsed.data.amount), parsed.data.currency),
        currency: parsed.data.currency,
      });
      toast.success('Budget line added');
      setBudgetAmount('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not add the budget line.');
    } finally {
      setSavingBudget(false);
    }
  };

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5',
        isDragging && 'ring-2 ring-ring',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-1 shrink-0">{controls}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-semibold text-foreground">
                Day {day.order}
              </h3>
              <Badge variant="secondary">{formatCalendarDate(day.dayDate)}</Badge>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {cityName(day.cityId)}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setConfirmDeleteDay(true)}
          disabled={busy}
          aria-label={`Delete ${dayLabel}`}
        >
          <TrashIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`day-city-${day._id}`}>City</Label>
          <CitySelect
            value={cityId}
            onChange={setCityId}
            initialCities={cities}
            ariaLabel={`City for day ${day.order}`}
            className="w-full"
            disabled={busy || savingDay}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`day-notes-${day._id}`}>Notes</Label>
          <Textarea
            id={`day-notes-${day._id}`}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
            rows={2}
            className="min-h-[64px]"
            placeholder="What happens on this day?"
            disabled={busy || savingDay}
          />
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          onClick={saveDay}
          disabled={!dirty || busy || savingDay}
        >
          {savingDay ? 'Saving…' : 'Save day'}
        </Button>
      </div>

      <section className="flex flex-col gap-2" aria-label={`Activities on day ${day.order}`}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-medium text-foreground">Activities</h4>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingActivity(null);
              setActivityDialogOpen(true);
            }}
            disabled={busy}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Add activity
          </Button>
        </div>

        {day.activities.length === 0 ? (
          <p className="text-xs text-muted-foreground">No activities yet for this day.</p>
        ) : (
          <AnimatedList className="flex flex-col gap-2">
            {day.activities.map((activity) => (
              <AnimatedListItem
                key={activity._id}
                className="rounded-lg border border-border bg-surface-subtle/40 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{activity.name}</p>
                    {activity.description && (
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {activity.description}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {activity.time && (
                        <span className="flex items-center gap-1">
                          <ClockIcon className="size-3.5" aria-hidden="true" />
                          {activity.time}
                        </span>
                      )}
                      {activity.costMinor !== undefined && activity.currency && (
                        <span className="flex items-center gap-1">
                          <CurrencyCircleDollarIcon className="size-3.5" aria-hidden="true" />
                          {formatMoney(activity.costMinor, activity.currency)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingActivity(activity);
                        setActivityDialogOpen(true);
                      }}
                      disabled={busy}
                      aria-label={`Edit ${activity.name}`}
                    >
                      <PencilSimpleIcon className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteActivityId(activity._id)}
                      disabled={busy}
                      aria-label={`Delete ${activity.name}`}
                    >
                      <TrashIcon className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {activity.images.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {activityImages(activity).map((image, imageIndex) => (
                      <li key={`${image.src}-${imageIndex}`} className="relative">
                        <KiboImageZoom
                          src={image.src}
                          alt={image.alt}
                          images={activityImages(activity)}
                          initialIndex={imageIndex}
                          className="size-16"
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon"
                          className="absolute -top-2 -right-2 size-6 rounded-full shadow-sm"
                          onClick={() =>
                            setDeleteImage({
                              activityId: activity._id,
                              imageId: imageFilename(activity.images[imageIndex]),
                            })
                          }
                          disabled={busy}
                          aria-label={`Remove ${image.alt}`}
                        >
                          <TrashIcon className="size-3.5" aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2">
                  <ImageUploadField
                    uploadUrl={`/api/activities/${encodeURIComponent(activity._id)}/images`}
                    maxFiles={5}
                    existingCount={activity.images.length}
                    onUploaded={(result) => {
                      const payload = result as { images?: string[] };
                      onUploadImage(
                        activity._id,
                        payload?.images ?? activity.images,
                      );
                    }}
                    label="Add images"
                    cropAspect={4 / 3}
                  />
                </div>
              </AnimatedListItem>
            ))}
          </AnimatedList>
        )}
      </section>

      <section className="flex flex-col gap-2" aria-label={`Budget lines for day ${day.order}`}>
        <h4 className="text-sm font-medium text-foreground">Budget lines</h4>
        {day.budgets.length > 0 && (
          <AnimatedList className="flex flex-col gap-1.5">
            {day.budgets.map((budget: BudgetEntry) => (
              <AnimatedListItem key={budget._id}>
                <EditorBudgetRow
                  budget={budget}
                  currencies={currencies}
                  busy={busy}
                  onUpdate={(input) => onUpdateBudget(budget._id, input)}
                  onDelete={() => onDeleteBudget(budget._id)}
                />
              </AnimatedListItem>
            ))}
          </AnimatedList>
        )}

        <form onSubmit={submitBudget} className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_7rem_auto]">
          <Select value={budgetCategory} onValueChange={setBudgetCategory}>
            <SelectTrigger aria-label={`Budget category for day ${day.order}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BUDGET_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {BUDGET_CATEGORY_LABELS[category]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            inputMode="decimal"
            placeholder="Amount"
            value={budgetAmount}
            onChange={(event) => setBudgetAmount(event.target.value)}
            aria-label={`Budget amount for day ${day.order}`}
            aria-invalid={Boolean(budgetErrors.amount)}
            aria-describedby={budgetErrors.amount ? `${budgetIdBase}-amount-error` : undefined}
            disabled={busy || savingBudget}
          />
          <CurrencySelect
            value={budgetCurrency}
            onChange={setBudgetCurrency}
            initialCurrencies={currencies}
            ariaLabel={`Budget currency for day ${day.order}`}
            className="w-full"
            disabled={busy || savingBudget}
          />
          <Button type="submit" size="sm" disabled={busy || savingBudget}>
            {savingBudget ? 'Adding…' : 'Add'}
          </Button>
          <div className="flex flex-col gap-1 sm:col-span-4">
            <FieldError id={`${budgetIdBase}-category-error`} message={budgetErrors.category} />
            <FieldError id={`${budgetIdBase}-amount-error`} message={budgetErrors.amount} />
            <FieldError id={`${budgetIdBase}-currency-error`} message={budgetErrors.currency} />
          </div>
        </form>
      </section>

      <EditorActivityDialog
        key={`${editingActivity?._id ?? 'new'}-${activityDialogOpen ? 'open' : 'closed'}`}
        open={activityDialogOpen}
        onOpenChange={(next) => {
          setActivityDialogOpen(next);
          if (!next) setEditingActivity(null);
        }}
        activity={editingActivity}
        currencies={currencies}
        isPending={busy}
        onSubmit={submitActivity}
      />

      <ConfirmDialog
        open={confirmDeleteDay}
        onOpenChange={setConfirmDeleteDay}
        title={`Delete day ${day.order}?`}
        description="Remaining days are renumbered and every date and budget total is recalculated. This cannot be undone."
        confirmLabel="Delete day"
        isPending={busy}
        onConfirm={async () => {
          await onDeleteDay();
          setConfirmDeleteDay(false);
          toast.success(`Day ${day.order} deleted`);
        }}
      />

      <ConfirmDialog
        open={deleteImage !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteImage(null);
        }}
        title="Remove this image?"
        description="The photo is deleted from the activity immediately."
        confirmLabel="Remove image"
        isPending={busy}
        onConfirm={async () => {
          if (deleteImage) {
            try {
              await onDeleteImage(deleteImage.activityId, deleteImage.imageId);
              toast.success('Image removed');
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Could not remove the image.',
              );
            }
          }
          setDeleteImage(null);
        }}
      />

      <ConfirmDialog
        open={deleteActivityId !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteActivityId(null);
        }}
        title="Delete this activity?"
        description="The activity is removed from this day immediately."
        confirmLabel="Delete activity"
        isPending={busy}
        onConfirm={async () => {
          if (deleteActivityId) {
            await onDeleteActivity(deleteActivityId);
            toast.success('Activity deleted');
          }
          setDeleteActivityId(null);
        }}
      />
    </div>
  );
}
