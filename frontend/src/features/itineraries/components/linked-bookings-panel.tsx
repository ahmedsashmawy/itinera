'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bed as BedIcon,
  Plane as AirplaneIcon,
  Link as LinkIcon,
  Trash2 as TrashIcon,
  TriangleAlert as WarningIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { useAuth } from '@/lib/auth/auth-context';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { getItinerary, linkBooking, unlinkBooking } from '../api';
import {
  classifyLinkError,
  flattenLinkedBookings,
  linkedBookingsSubtotal,
  loadBookingCandidates,
  selectLinkableBookings,
  type DisplayLinkedBooking,
  type LinkableBooking,
} from '../linked-bookings';
import type { Itinerary } from '../types';

/**
 * ITN-27 (bonus). The booking list is private, so it is fetched in the browser
 * over `/api`; every link/unlink response is the fully recomputed itinerary and
 * replaces the island's state, including `totals` (PAY-04 actuals stay in the platform currency).
 */
export function LinkedBookingsPanel({
  itinerary,
  onItineraryChange,
}: {
  itinerary: Itinerary;
  onItineraryChange: (next: Itinerary) => void;
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  /** All linkable bookings — kept separate so linked rows keep their labels. */
  const [allBookings, setAllBookings] = React.useState<LinkableBooking[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [linkOpen, setLinkOpen] = React.useState(false);
  const [dayId, setDayId] = React.useState('');
  const [bookingKey, setBookingKey] = React.useState('');
  const [linkBusy, setLinkBusy] = React.useState(false);
  const [unlinkTarget, setUnlinkTarget] = React.useState<DisplayLinkedBooking | null>(null);
  const [unlinkBusy, setUnlinkBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const { flights, hotels } = await loadBookingCandidates();
      setAllBookings(selectLinkableBookings(flights, hotels, []));
      setLoadError(null);
    } catch (error) {
      if (classifyLinkError(error) === 'auth') {
        redirectToLogin();
        return;
      }
      setLoadError('Your bookings could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [redirectToLogin]);

  React.useEffect(() => {
    // Reads private bookings from the external `/api` system; link/unlink also
    // refresh the list explicitly so the picker drops what is now linked.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const links = React.useMemo(
    () => flattenLinkedBookings(itinerary.days, allBookings),
    [itinerary.days, allBookings],
  );
  // The picker offers only bookings that are not linked anywhere yet — the
  // backend rejects duplicates with 400 VALIDATION_FAILED.
  const candidates = React.useMemo(() => {
    const linkedKeys = new Set(allLinked(itinerary).map((l) => `${l.bookingType}:${l.bookingId}`));
    return allBookings.filter(
      (entry) => !linkedKeys.has(`${entry.bookingType}:${entry.bookingId}`),
    );
  }, [allBookings, itinerary]);
  const subtotal = linkedBookingsSubtotal(itinerary.days);

  const applyUpdate = React.useCallback(
    (updated: Itinerary) => {
      onItineraryChange(updated);
      router.refresh();
    },
    [onItineraryChange, router],
  );

  /** Shared 400 / 409 / 401 handling for both link and unlink. */
  const handleError = React.useCallback(
    async (error: unknown, fallback: string) => {
      switch (classifyLinkError(error)) {
        case 'auth':
          redirectToLogin();
          return;
        case 'version_conflict': {
          toast.error('This itinerary changed elsewhere. Loading the latest version.');
          try {
            applyUpdate(await getItinerary(itinerary._id));
          } catch {
            router.refresh();
          }
          return;
        }
        case 'validation':
        case 'not_found':
        default:
          toast.error(error instanceof Error ? error.message : fallback);
      }
    },
    [applyUpdate, itinerary._id, redirectToLogin, router],
  );

  const openLinkDialog = () => {
    setDayId(itinerary.days[0]?._id ?? '');
    setBookingKey('');
    setLinkOpen(true);
  };

  const confirmLink = async () => {
    const candidate = candidates.find(
      (entry) => `${entry.bookingType}:${entry.bookingId}` === bookingKey,
    );
    // The Link button stays disabled until both a day and a booking are chosen.
    if (!candidate || !dayId) return;
    setLinkBusy(true);
    try {
      const updated = await linkBooking(itinerary._id, {
        dayId,
        bookingType: candidate.bookingType,
        bookingId: candidate.bookingId,
      });
      applyUpdate(updated);
      toast.success(`${candidate.label} linked to day ${dayIndex(updated, dayId)}`);
      setLinkOpen(false);
      // Keep the picker in sync with what is now already linked.
      await refreshCandidates();
    } catch (error) {
      await handleError(error, 'The booking could not be linked.');
    } finally {
      setLinkBusy(false);
    }
  };

  const refreshCandidates = async () => {
    try {
      const { flights, hotels } = await loadBookingCandidates();
      setAllBookings(selectLinkableBookings(flights, hotels, []));
    } catch {
      // The mutation succeeded; a stale picker is better than a failed toast.
    }
  };

  const confirmUnlink = async () => {
    const target = unlinkTarget;
    if (!target) return;
    setUnlinkBusy(true);
    try {
      // CRITICAL: the booking's id, never the embedded subdocument `_id`.
      const updated = await unlinkBooking(itinerary._id, target.bookingId);
      applyUpdate(updated);
      toast.success(`${target.label} unlinked`);
      setUnlinkTarget(null);
      await refreshCandidates();
    } catch (error) {
      await handleError(error, 'The booking could not be unlinked.');
    } finally {
      setUnlinkBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-lg font-semibold text-foreground">Linked bookings</h2>
          <p className="text-xs text-muted-foreground">
            Confirmed flights and hotels assigned to a day feed the budget.
          </p>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-xs text-muted-foreground">Bookings · {PLATFORM_CURRENCY}</span>
          <span className="font-mono text-sm font-medium tabular-nums text-foreground">
            {formatMoney(subtotal, PLATFORM_CURRENCY)}
          </span>
        </div>
      </header>

      {links.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          No bookings linked yet. Link one below to add its confirmed cost to the budget.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {links.map((link) => (
            <li key={link._id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
              <Badge variant={link.bookingType === 'flight' ? 'confirmed' : 'secondary'}>
                {link.bookingType === 'flight' ? (
                  <AirplaneIcon className="size-3" aria-hidden="true" />
                ) : (
                  <BedIcon className="size-3" aria-hidden="true" />
                )}
                <span className="capitalize">{link.bookingType}</span>
              </Badge>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link
                  href={`/bookings/${link.bookingType === 'flight' ? 'flights' : 'hotels'}/${link.bookingId}`}
                  className="truncate text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  {link.label}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  Day {link.dayOrder}
                  {link.detail ? ` · ${link.detail}` : ''}
                </span>
              </div>
              <span className="font-mono text-sm tabular-nums text-foreground">
                {formatMoney(link.amountMinor, PLATFORM_CURRENCY)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                aria-label={`Unlink ${link.label}`}
                onClick={() => setUnlinkTarget(link)}
              >
                <TrashIcon className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <WarningIcon className="size-4 shrink-0" aria-hidden="true" />
          <span>{loadError}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-foreground"
            onClick={() => void load()}
          >
            Try again
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={openLinkDialog}
          disabled={itinerary.days.length === 0 || loading || candidates.length === 0}
          aria-describedby={
            itinerary.days.length === 0
              ? 'link-booking-needs-day'
              : candidates.length === 0 && !loading
                ? 'link-booking-needs-confirmed'
                : undefined
          }
          title={
            itinerary.days.length === 0
              ? 'Add a day to this itinerary first'
              : candidates.length === 0
                ? 'Confirm a flight or hotel booking first'
                : undefined
          }
        >
          <LinkIcon data-icon="inline-start" aria-hidden="true" />
          {loading ? 'Loading bookings…' : 'Link a booking'}
        </Button>
        {itinerary.days.length === 0 && (
          <p id="link-booking-needs-day" className="text-sm text-muted-foreground">
            Add a day to this itinerary before linking a booking.
          </p>
        )}
        {itinerary.days.length > 0 && candidates.length === 0 && !loading && (
          <p id="link-booking-needs-confirmed" className="text-sm text-muted-foreground">
            No confirmed bookings to link yet. Book a flight or stay first.{' '}
            <Link href="/help#linked-bookings" className="text-primary underline-offset-4 hover:underline">
              Why link a booking?
            </Link>
          </p>
        )}
      </div>

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link a confirmed booking</DialogTitle>
            <DialogDescription>
              Its confirmed cost is added to the itinerary budget as actual spend, in{' '}
              {PLATFORM_CURRENCY}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="link-booking-day">Day</Label>
              <Select value={dayId} onValueChange={setDayId}>
                <SelectTrigger id="link-booking-day">
                  <SelectValue placeholder="Choose a day" />
                </SelectTrigger>
                <SelectContent>
                  {itinerary.days.map((day) => (
                    <SelectItem key={day._id} value={day._id}>
                      Day {day.order}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="link-booking-choice">Booking</Label>
              <Select value={bookingKey} onValueChange={setBookingKey}>
                <SelectTrigger id="link-booking-choice">
                  <SelectValue placeholder="Choose a booking" />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((entry) => (
                    <SelectItem
                      key={`${entry.bookingType}:${entry.bookingId}`}
                      value={`${entry.bookingType}:${entry.bookingId}`}
                    >
                      {entry.label}
                      {entry.detail ? ` · ${entry.detail}` : ''} ·{' '}
                      {formatMoney(entry.amountMinor, PLATFORM_CURRENCY)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void confirmLink()} disabled={linkBusy || !bookingKey || !dayId}>
              {linkBusy ? 'Linking…' : 'Link booking'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={unlinkTarget !== null}
        onOpenChange={(open) => {
          if (!open) setUnlinkTarget(null);
        }}
        title="Unlink this booking?"
        description="The booking itself stays. Its cost is removed from this itinerary's budget."
        confirmLabel="Unlink booking"
        cancelLabel="Keep linked"
        isPending={unlinkBusy}
        onConfirm={() => void confirmUnlink()}
      />
    </section>
  );
}

function allLinked(itinerary: Itinerary) {
  return itinerary.days.flatMap((day) => day.linkedBookings);
}

function dayIndex(itinerary: Itinerary, dayId: string): number {
  return itinerary.days.find((day) => day._id === dayId)?.order ?? 0;
}
