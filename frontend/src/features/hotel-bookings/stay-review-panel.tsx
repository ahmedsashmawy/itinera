'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  MessageCircleText as ChatCircleTextIcon,
  Pencil as PencilSimpleIcon,
  CircleAlert as WarningCircleIcon,
} from 'lucide-react';
import { TrashIcon } from '@/components/icons/trash-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { KiboRating } from '@/components/kibo/rating';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { cn } from '@/lib/utils';
import {
  RATING_MAX,
  RATING_MIN,
  REVIEW_COMMENT_MAX,
  buildReviewCreate,
  buildReviewPatch,
  type HotelReview,
  type ReviewFormValues,
} from './hotel-booking-model';

const reviewSchema = z.object({
  rating: z
    .number()
    .int()
    .min(RATING_MIN, 'Choose a rating from 1 to 5 stars.')
    .max(RATING_MAX, 'Choose a rating from 1 to 5 stars.'),
  comment: z.string().max(REVIEW_COMMENT_MAX, `Keep the review to ${REVIEW_COMMENT_MAX} characters or fewer.`),
});

export function myReviewQueryKey(bookingId: string) {
  return ['my-hotel-review', bookingId] as const;
}

/**
 * Resolve the author's review of this stay directly. A 404 (or a null body)
 * simply means "not reviewed yet"; capped hotel-list pagination must not hide a
 * review that lives beyond the first 500 entries.
 */
async function findMyReview(bookingId: string): Promise<HotelReview | null> {
  try {
    const review = await apiFetch<HotelReview | null>(
      `/api/hotel-bookings/${encodeURIComponent(bookingId)}/review`,
    );
    return review ?? null;
  } catch (error) {
    if (error instanceof ApiRequestError && (error.status === 404 || error.code === 'NOT_FOUND')) {
      return null;
    }
    throw error;
  }
}

export interface StayReviewPanelProps {
  bookingId: string;
  hotelId: string;
  hotelName: string;
}

/**
 * HTL-23: one rating (1-5) and an optional review (max 1000 characters) per
 * Completed reservation, whatever its room count; the author can edit or delete it.
 */
export function StayReviewPanel({ bookingId, hotelId, hotelName }: StayReviewPanelProps) {
  const queryClient = useQueryClient();
  const headingId = React.useId();
  const [editing, setEditing] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const { ref, triggerProps } = useIconTrigger();

  const reviewQuery = useQuery({
    queryKey: myReviewQueryKey(bookingId),
    queryFn: () => findMyReview(bookingId),
  });
  const review = reviewQuery.data ?? null;

  const afterChange = (next: HotelReview | null) => {
    queryClient.setQueryData(myReviewQueryKey(bookingId), next);
    // The hotel's average and list change with every review edit (HTL-23/24).
    void queryClient.invalidateQueries({ queryKey: ['hotel-reviews', hotelId] });
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch<{ id: string; deleted: true }>(`/api/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  });

  const handleDelete = async () => {
    if (!review) return;
    try {
      await deleteMutation.mutateAsync(review.id);
      afterChange(null);
      setConfirmDelete(false);
      setEditing(false);
      toast.success('Your review was deleted.');
    } catch (error) {
      setConfirmDelete(false);
      toast.error(error instanceof Error ? error.message : 'The review could not be deleted.');
      void reviewQuery.refetch();
    }
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="font-display text-xl font-semibold text-foreground">
          Your review
        </h2>
        <p className="text-sm text-muted-foreground">
          One review per stay, however many rooms you booked. It counts toward {hotelName}&apos;s rating.
        </p>
      </div>

      {reviewQuery.isPending ? (
        <div className="flex flex-col gap-2" aria-hidden="true">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : reviewQuery.isError ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Your review could not load</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{reviewQuery.error instanceof Error ? reviewQuery.error.message : 'Please try again.'}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void reviewQuery.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : !review ? (
        <ReviewForm
          idPrefix={`${headingId}-create`}
          defaultValues={{ rating: 0, comment: '' }}
          submitLabel="Post review"
          onSubmit={async (values) => {
            const created = await apiFetch<HotelReview>(`/api/hotel-bookings/${encodeURIComponent(bookingId)}/review`, {
              method: 'POST',
              body: JSON.stringify(buildReviewCreate(values)),
            });
            afterChange(created);
            toast.success('Thanks, your review is posted.');
          }}
          onKnownError={(error) => {
            if (error.code === 'DUPLICATE') {
              void reviewQuery.refetch();
              return 'You already reviewed this stay. It is shown below; you can edit it.';
            }
            if (error.code === 'REVIEW_NOT_ELIGIBLE') {
              return 'Only a completed stay can be reviewed. Check back after your check-out date.';
            }
            return null;
          }}
        />
      ) : editing ? (
        <ReviewForm
          idPrefix={`${headingId}-edit`}
          defaultValues={{ rating: review.rating, comment: review.comment ?? '' }}
          submitLabel="Save changes"
          onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            const patch = buildReviewPatch(review, values);
            // PATCH rejects an empty body; nothing changed means nothing to send.
            if (patch) {
              const updated = await apiFetch<HotelReview>(`/api/reviews/${encodeURIComponent(review.id)}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
              });
              afterChange(updated);
              toast.success('Your review is updated.');
            }
            setEditing(false);
          }}
          onKnownError={(error) => {
            if (error.code === 'NOT_FOUND' || error.code === 'FORBIDDEN') {
              // The form unmounts when editing ends, so its inline message would be lost: toast it.
              toast.error('This review can no longer be changed.');
              void reviewQuery.refetch();
              setEditing(false);
              return 'This review can no longer be changed.';
            }
            return null;
          }}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <KiboRating value={review.rating} readOnly label="Your rating" />
            <span className="font-mono text-sm text-muted-foreground tabular-nums">
              {review.rating}/{RATING_MAX}
            </span>
          </div>
          {review.comment ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{review.comment}</p>
          ) : (
            <p className="text-sm text-muted-foreground">No written review, just the rating.</p>
          )}
          {review.reply && (
            <div className="rounded-lg border border-border bg-surface-subtle p-3 text-sm">
              <p className="mb-1 inline-flex items-center gap-1.5 font-medium text-foreground">
                <ChatCircleTextIcon aria-hidden="true" className="size-4 text-primary" />
                Reply from {hotelName}
              </p>
              <p className="whitespace-pre-line text-muted-foreground">{review.reply.body}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
              <PencilSimpleIcon aria-hidden="true" data-icon="inline-start" />
              Edit review
            </Button>
            <Button type="button" variant="ghost" size="sm" className="text-status-danger" onClick={() => setConfirmDelete(true)} {...triggerProps}>
              <TrashIcon ref={ref} duration={0.8} size={16} aria-hidden="true" data-icon="inline-start" />
              Delete review
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete your review?"
        description={`Your rating and review of ${hotelName} are removed and the hotel's average is recalculated. You can write a new one afterwards.`}
        confirmLabel="Delete review"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </section>
  );
}

interface ReviewFormProps {
  idPrefix: string;
  defaultValues: ReviewFormValues;
  submitLabel: string;
  onSubmit: (values: ReviewFormValues) => Promise<void>;
  /** Returns a message for an error the panel understands, or null to map it onto the fields. */
  onKnownError: (error: ApiRequestError) => string | null;
  onCancel?: () => void;
}

function ReviewForm({ idPrefix, defaultValues, submitLabel, onSubmit, onKnownError, onCancel }: ReviewFormProps) {
  const [formError, setFormError] = React.useState<string | null>(null);
  const form = useForm<ReviewFormValues>({ resolver: zodResolver(reviewSchema), defaultValues });
  const {
    control,
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting, submitCount },
  } = form;
  const rating = useWatch({ control, name: 'rating' });
  const comment = useWatch({ control, name: 'comment' }) ?? '';

  const ratingId = `${idPrefix}-rating`;
  const commentId = `${idPrefix}-comment`;
  const summary: FormErrorSummaryItem[] = [
    ...(errors.rating ? [{ fieldId: ratingId, label: 'rating' }] : []),
    ...(errors.comment ? [{ fieldId: commentId, label: 'review text' }] : []),
  ];

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      const known = error instanceof ApiRequestError ? onKnownError(error) : null;
      setFormError(known ?? applyApiErrors(form, error));
    }
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <FormErrorSummary errors={summary} submitCount={submitCount} headingAs="h3" />

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-foreground">Rating</legend>
        <div
          id={ratingId}
          tabIndex={-1}
          aria-describedby={errors.rating ? `${ratingId}-error` : undefined}
          className="self-start rounded-md outline-none focus-visible:outline-2 focus-visible:outline-ring"
        >
          <KiboRating
            value={rating}
            label="Your rating"
            onChange={(value) => setValue('rating', value, { shouldValidate: submitCount > 0, shouldDirty: true })}
          />
        </div>
        {errors.rating?.message && (
          <p id={`${ratingId}-error`} className="text-xs text-status-danger">
            {errors.rating.message}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={commentId}>
            Review <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <span
            className={cn(
              'font-mono text-xs tabular-nums',
              comment.length > REVIEW_COMMENT_MAX ? 'text-status-danger' : 'text-muted-foreground',
            )}
          >
            {comment.length}/{REVIEW_COMMENT_MAX}
          </span>
        </div>
        <Textarea
          id={commentId}
          rows={4}
          placeholder="What stood out about your stay?"
          aria-invalid={Boolean(errors.comment)}
          aria-describedby={errors.comment ? `${commentId}-error` : undefined}
          {...register('comment')}
        />
        {errors.comment?.message && (
          <p id={`${commentId}-error`} className="text-xs text-status-danger">
            {errors.comment.message}
          </p>
        )}
      </div>

      {formError && (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="accent" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
