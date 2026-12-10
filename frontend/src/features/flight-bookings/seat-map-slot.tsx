import { ArmchairIcon } from '@phosphor-icons/react/dist/ssr';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * FLT-28 slot. TODO(P3): mount P3's `<SeatMapPicker bookingId={bookingId}
 * segments={segments} passengers={passengers} onAssigned={refresh} />` here once
 * the bonus seat-map widget merges; until then the card tells the traveller
 * where seat selection will live instead of rendering a broken control.
 */
export function SeatMapSlot({ bookingId }: { bookingId: string }) {
  return (
    <Card>
      <CardHeader className="p-5 pb-2">
        <CardTitle as="h2" className="flex items-center gap-2 text-base">
          <ArmchairIcon aria-hidden="true" weight="duotone" className="size-4.5 text-primary" />
          Seat selection
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5 pt-2">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Interactive seat maps arrive with the flight seat widget. Your cabin and passenger count
          are already confirmed for this booking; check-in opens before departure.
        </p>
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">Booking {bookingId}</p>
      </CardContent>
    </Card>
  );
}
