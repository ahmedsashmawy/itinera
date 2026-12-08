import type { PageMeta } from '@/lib/api/types';

export type BookingKind = 'flight' | 'hotel';
export type BookingStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'completed'
  | 'expired'
  | 'cancelled';

export interface AdminBookingView {
  _id: string;
  type: BookingKind;
  reference: string | null;
  user: { _id: string; name: string | null; email: string | null };
  provider: { _id: string | null; type: BookingKind; name: string | null };
  dates: {
    departureUtc?: string;
    arrivalUtc?: string;
    checkIn?: string;
    checkOut?: string;
  };
  totalMinor: number;
  status: BookingStatus;
  createdAt: string;
}

export type ReportTargetType = 'post' | 'comment' | 'review' | 'itinerary';
export type ReportStatus = 'open' | 'dismissed' | 'hidden' | 'deleted';
export type ReportDecision = 'dismiss' | 'hide' | 'delete';

export interface ReportView {
  _id: string;
  reporter: { _id: string; name: string; email: string };
  targetType: ReportTargetType;
  targetId: string;
  target: { _id: string; type: ReportTargetType; exists: boolean; preview?: string };
  reason: string;
  status: ReportStatus;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export type AuditAction =
  | 'account_suspended'
  | 'content_deleted'
  | 'provider_deactivated'
  | 'moderator_created'
  | 'admin_password_reset'
  | 'report_decided';

export interface AuditLogRow {
  _id: string;
  actorId: string;
  action: AuditAction;
  targetType: string;
  targetId: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface PagedRows<T> {
  data: T[];
  meta: PageMeta;
}
