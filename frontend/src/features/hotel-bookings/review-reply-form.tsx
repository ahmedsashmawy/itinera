'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { CornerUpLeft as ArrowBendUpLeftIcon, CircleAlert as WarningCircleIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { cn } from '@/lib/utils';
import { REVIEW_REPLY_MAX, type HotelReview, type HotelReviewsPage } from './hotel-booking-model';

const replySchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write a reply before posting.')
    .max(REVIEW_REPLY_MAX, `Keep the reply to ${REVIEW_REPLY_MAX} characters or fewer.`),
});

type ReplyFormValues = z.infer<typeof replySchema>;

export interface ReviewReplyFormProps {
  review: HotelReview;
}

/**
 * HTL-26 (bonus): the hotel's moderator answers a review once with
 * `POST /api/reviews/:id/reply`. Rendered only when `canReplyToReview` allows it.
 */
export function ReviewReplyForm({ review }: ReviewReplyFormProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const openButtonRef = React.useRef<HTMLButtonElement>(null);
  const bodyId = `reply-${review.id}`;

  const form = useForm<ReplyFormValues>({ resolver: zodResolver(replySchema), defaultValues: { body: '' } });
  const {
    control,
    register,
    reset,
    setFocus,
    handleSubmit,
    formState: { errors, isSubmitting, submitCount },
  } = form;
  const body = useWatch({ control, name: 'body' }) ?? '';

  React.useEffect(() => {
    if (open) setFocus('body');
  }, [open, setFocus]);

  const refreshReviews = () => queryClient.invalidateQueries({ queryKey: ['hotel-reviews', review.hotelId] });

  const close = () => {
    reset();
    setFormError(null);
    setOpen(false);
    requestAnimationFrame(() => openButtonRef.current?.focus());
  };

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const updated = await apiFetch<HotelReview>(`/api/reviews/${encodeURIComponent(review.id)}/reply`, {
        method: 'POST',
        body: JSON.stringify({ body: values.body }),
      });
      // Show the reply at once on every cached page of this hotel's reviews, then confirm with the server.
      queryClient.setQueriesData<HotelReviewsPage>({ queryKey: ['hotel-reviews', review.hotelId] }, (page) =>
        page ? { ...page, data: page.data.map((item) => (item.id === updated.id ? updated : item)) } : page,
      );
      toast.success('Your reply is posted.');
      void refreshReviews();
    } catch (error) {
      if (error instanceof ApiRequestError && (error.code === 'DUPLICATE' || error.code === 'NOT_FOUND')) {
        // The form disappears once the list refreshes, so the reason goes in a toast.
        toast.error(
          error.code === 'DUPLICATE'
            ? 'This review already has a reply.'
            : 'This review is no longer visible, so it cannot be answered.',
        );
        void refreshReviews();
        return;
      }
      if (error instanceof ApiRequestError && error.code === 'FORBIDDEN') {
        setFormError("Only this hotel's moderator can reply to its reviews.");
        return;
      }
      setFormError(applyApiErrors(form, error));
    }
  });

  if (!open) {
    return (
      <Button ref={openButtonRef} type="button" variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
        <ArrowBendUpLeftIcon aria-hidden="true" data-icon="inline-start" />
        Reply as the hotel
      </Button>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3 rounded-lg border border-border bg-surface-subtle p-3">
      <FormErrorSummary
        errors={errors.body ? [{ fieldId: bodyId, label: 'reply' }] : []}
        submitCount={submitCount}
        headingAs="h3"
      />
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={bodyId}>Reply to {review.author}</Label>
          <span
            className={cn(
              'font-mono text-xs tabular-nums',
              body.length > REVIEW_REPLY_MAX ? 'text-status-danger' : 'text-muted-foreground',
            )}
          >
            {body.length}/{REVIEW_REPLY_MAX}
          </span>
        </div>
        <Textarea
          id={bodyId}
          rows={3}
          placeholder="Thank the guest or answer their point. You can reply only once."
          aria-invalid={Boolean(errors.body)}
          aria-describedby={errors.body ? `${bodyId}-error` : undefined}
          {...register('body')}
        />
        {errors.body?.message && (
          <p id={`${bodyId}-error`} className="text-xs text-status-danger">
            {errors.body.message}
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
        <Button type="submit" variant="accent" size="sm" disabled={isSubmitting}>
          {isSubmitting ? 'Posting…' : 'Post reply'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={close} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
