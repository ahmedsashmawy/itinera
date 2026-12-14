'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bed as BedIcon, MapPin as MapPinIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/pickers/stepper';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState } from '@/components/shared/empty-state';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { getItineraryHotels } from '../api';
import type { CityGroup, ItineraryHotelsView } from '../types';

/**
 * ITN-25: hotels available for each city chapter, priced for the group's
 * check-in/check-out range. Reads the backend finder, never a client search.
 */
export function HotelFinder({
  itineraryId,
  groups,
  cityName,
}: {
  itineraryId: string;
  groups: CityGroup[];
  cityName: (cityId: string) => string;
}) {
  const [groupIndex, setGroupIndex] = React.useState<string>(
    groups[0] ? String(groups[0].groupIndex) : '',
  );
  const [guests, setGuests] = React.useState('2');
  const [rooms, setRooms] = React.useState('1');
  const [result, setResult] = React.useState<ItineraryHotelsView | null>(null);
  const [loading, setLoading] = React.useState(false);

  const effectiveGroupIndex = groups.some(
    (group) => String(group.groupIndex) === groupIndex,
  )
    ? groupIndex
    : groups[0]
      ? String(groups[0].groupIndex)
      : '';

  const guestCount = Math.max(1, Number(guests) || 1);
  const roomCount = Math.min(9, Math.max(1, Number(rooms) || 1));

  const search = async () => {
    // The button is disabled until the itinerary has a city day.
    if (effectiveGroupIndex === '') return;
    setLoading(true);
    try {
      const view = await getItineraryHotels(itineraryId, {
        groupIndex: Number(effectiveGroupIndex),
        guests: guestCount,
        rooms: roomCount,
      });
      setResult(view);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load hotels.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-foreground">Hotels by city</h2>
        <p className="text-xs text-muted-foreground">
          Availability comes from the same hotel inventory the booking flow uses.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="hotel-group">City chapter</Label>
          <Select value={effectiveGroupIndex} onValueChange={setGroupIndex}>
            <SelectTrigger id="hotel-group" aria-label="Hotel city chapter">
              <SelectValue placeholder="Choose a chapter" />
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectItem key={group.groupIndex} value={String(group.groupIndex)}>
                  {cityName(group.cityId)} · {group.dayCount}{' '}
                  {group.dayCount === 1 ? 'day' : 'days'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="hotel-guests">Guests</Label>
          <Stepper
            id="hotel-guests"
            label="Guests"
            value={guestCount}
            min={1}
            onChange={(next) => setGuests(String(next))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="hotel-rooms">Rooms</Label>
          <Stepper
            id="hotel-rooms"
            label="Rooms"
            value={roomCount}
            min={1}
            max={9}
            onChange={(next) => setRooms(String(next))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-end">
            <Button
              type="button"
              size="sm"
              onClick={search}
              disabled={loading || groups.length === 0}
              aria-describedby={groups.length === 0 ? 'hotels-need-day' : undefined}
              title={groups.length === 0 ? 'Add a day with a city first' : undefined}
            >
              {loading ? 'Searching…' : 'Find hotels'}
            </Button>
          </div>
          {groups.length === 0 && (
            <p id="hotels-need-day" className="text-xs text-muted-foreground">
              Add a day with a city before searching for hotels.
            </p>
          )}
        </div>
      </div>

      {result && result.data.length === 0 && (
        <EmptyState
          title="No hotels available"
          description="No hotel has a free room for these dates and guest count. Try fewer guests or a different chapter."
          icon={<BedIcon className="size-5" aria-hidden="true" />}
        />
      )}

      {result && result.data.length > 0 && (
        <ul className="flex flex-col gap-2">
          {result.data.map((hotel) => (
            <li
              key={hotel.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{hotel.name}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPinIcon className="size-3.5" aria-hidden="true" />
                  {cityName(hotel.cityId)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{hotel.freeRoomCount} free</Badge>
                <span className="font-mono text-sm tabular-nums text-foreground">
                  {formatMoney(hotel.priceMinor, PLATFORM_CURRENCY)}
                </span>
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/hotels/${hotel.id}?checkIn=${result.checkIn}&checkOut=${result.checkOut}`}
                  >
                    View hotel
                  </Link>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
