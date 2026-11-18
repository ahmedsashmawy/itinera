/**
 * GEN-09 and GEN-10 vocabulary, exactly as data-model.md 25 and api-conventions.md 9
 * fix it. A target type or a status outside these lists is a 400, never a silently
 * empty page.
 */
export const REPORT_TARGET_TYPES = ['post', 'comment', 'review', 'itinerary'] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_STATUSES = ['open', 'dismissed', 'hidden', 'deleted'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_DECISIONS = ['dismiss', 'hide', 'delete'] as const;
export type ReportDecision = (typeof REPORT_DECISIONS)[number];

export const REPORT_DECISION_STATUS: Readonly<Record<ReportDecision, ReportStatus>> = {
  dismiss: 'dismissed',
  hide: 'hidden',
  delete: 'deleted',
};

/** The collection that owns each reportable resource (P7's and P8's schemas). */
export const CONTENT_COLLECTIONS: Readonly<Record<ReportTargetType, string>> = {
  post: 'posts',
  comment: 'comments',
  review: 'reviews',
  itinerary: 'itineraries',
};

export const CONTENT_LABELS: Readonly<Record<ReportTargetType, string>> = {
  post: 'Post',
  comment: 'Comment',
  review: 'Review',
  itinerary: 'Itinerary',
};
