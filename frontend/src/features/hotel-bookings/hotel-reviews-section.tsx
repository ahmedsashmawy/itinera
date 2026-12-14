'use client';

import * as React from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  MessageCircleText as ChatCircleTextIcon,
  Star as StarIcon,
  CircleAlert as WarningCircleIcon,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { KiboRating } from '@/components/kibo/rating';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { ReportContentButton } from '@/features/reports/report-content-button';
import { apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';
import {
  RATING_MAX,
  canReplyToReview,
  plural,
  type HotelReview,
  type HotelReviewsPage,
} from './hotel-booking-model';
import { ReviewReplyForm } from './review-reply-form';

export interface HotelReviewsSectionProps {
  hotelId: string;
  initialRatingAvg: number;
  initialRatingCount: number;
}

const reviewDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * HTL-24 island mounted by P5 on `/hotels/[id]`: the hotel's average rating,
 * number of ratings and its reviews, newest first, 10 per page. The summary
 * comes from `meta` so it follows every review change. HTL-26 (bonus): the
 * hotel's own moderator can reply once to each review that has no reply yet.
 */
export function HotelReviewsSection({ hotelId, initialRatingAvg, initialRatingCount }: HotelReviewsSectionProps) {
  const { user } = useAuth();
  const headingId = React.useId();
  const [page, setPage] = React.useState(1);

  const reviewsQuery = useQuery({
    queryKey: ['hotel-reviews', hotelId, page],
    queryFn: () =>
      apiFetch<HotelReviewsPage>(`/api/hotels/${encodeURIComponent(hotelId)}/reviews?page=${page}`),
    placeholderData: keepPreviousData,
  });

  const ratingAvg = reviewsQuery.data?.meta.ratingAvg ?? initialRatingAvg;
  const ratingCount = reviewsQuery.data?.meta.ratingCount ?? initialRatingCount;
  const reviews = reviewsQuery.data?.data ?? [];

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h2 id={headingId} className="font-display text-2xl font-semibold text-foreground">
          Guest reviews
        </h2>
        <div className="flex items-center gap-3">
          {ratingCount > 0 ? (
            <>
              <span className="font-mono text-3xl font-semibold text-foreground tabular-nums">{ratingAvg.toFixed(1)}</span>
              <span className="flex flex-col gap-0.5">
                <KiboRating value={ratingAvg} readOnly label="Average rating" />
                <span className="text-xs text-muted-foreground">{plural(ratingCount, 'rating', 'ratings')}</span>
              </span>
            </>
          ) : (
            <span className="text-sm text-muted-foreground">Not rated yet</span>
          )}
        </div>
      </div>

      {reviewsQuery.isPending ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : reviewsQuery.isError && !reviewsQuery.data ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Reviews could not load</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{reviewsQuery.error instanceof Error ? reviewsQuery.error.message : 'Please try again.'}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void reviewsQuery.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : reviews.length === 0 ? (
        <EmptyState
          headingAs="h3"
          icon={<StarIcon aria-hidden="true" className="size-5" />}
          title="No reviews yet"
          description="Guests can review this hotel after a completed stay."
        />
      ) : (
        <div className="flex flex-col gap-4" aria-busy={reviewsQuery.isFetching || undefined}>
          <ul className={cn('flex flex-col gap-3 transition-opacity', reviewsQuery.isPlaceholderData && 'opacity-60')}>
            {reviews.map((review) => (
              <li key={review.id}>
                <ReviewCard
                  review={review}
                  canReport={user?.id !== review.userId}
                  canReply={canReplyToReview(user, review)}
                />
              </li>
            ))}
          </ul>
          {reviewsQuery.data && <PaginationBar meta={reviewsQuery.data.meta} onPageChange={setPage} />}
        </div>
      )}
    </section>
  );
}

function ReviewCard({ review, canReport, canReply }: { review: HotelReview; canReport: boolean; canReply: boolean }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate font-medium text-foreground">{review.author}</span>
          <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <KiboRating value={review.rating} readOnly label={`${review.author}'s rating`} />
            <span className="font-mono tabular-nums">
              {review.rating}/{RATING_MAX}
            </span>
            <span aria-hidden="true">·</span>
            <time dateTime={review.createdAt} className="font-mono tabular-nums">
              {reviewDate.format(new Date(review.createdAt))}
            </time>
          </span>
        </div>
        {canReport && <ReportContentButton targetType="review" targetId={review.id} size="sm" />}
      </header>
      {review.comment && <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{review.comment}</p>}
      {review.reply && (
        <div className="rounded-lg border border-border bg-surface-subtle p-3 text-sm">
          <p className="mb-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-medium text-foreground">
            <ChatCircleTextIcon aria-hidden="true" className="size-4 text-primary" />
            Reply from the hotel
            <span aria-hidden="true" className="text-muted-foreground">·</span>
            <time dateTime={review.reply.at} className="font-mono text-xs font-normal text-muted-foreground tabular-nums">
              {reviewDate.format(new Date(review.reply.at))}
            </time>
          </p>
          <p className="whitespace-pre-line text-muted-foreground">{review.reply.body}</p>
        </div>
      )}
      {canReply && <ReviewReplyForm review={review} />}
    </article>
  );
}
