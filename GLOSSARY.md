# Travel Planning & Booking Platform

A full-stack travel planning and booking platform for searching flights and hotels, holding and booking them, and planning itineraries around them. This glossary fixes the words the team would otherwise use differently. It defines concepts only; no schema, no endpoints.

## Language

### Accounts

**Supported currency**:
A currency code present in Countries.csv. Every field that accepts a currency validates against that list and rejects anything else (INVALID_CURRENCY).
_Avoid_: Available currency, allowed currency, currency dropdown

**Platform currency**:
The single currency all flight and hotel prices, payments and refunds are expressed in (PAY-04). Itinerary budgets and transport costs keep their own currency, drawn from the supported list.
_Avoid_: Base currency, default currency, display currency

**Suspended account**:
An account that cannot log in but keeps its bookings, and whose content stays visible (ACC-16). Suspension is a punishment; it hides nothing.
_Avoid_: Deactivated, disabled, banned

**Deactivated account**:
An account that cannot log in, whose posts and public itineraries are hidden and whose comments and reviews read "Deleted user"; deactivation is refused while the user has upcoming Confirmed bookings (ACC-12).
_Avoid_: Suspended, closed, removed

**Deactivated provider**:
An airline or hotel hidden from search and unbookable, while its existing Confirmed bookings stay valid and the affected parties are notified (ACC-15).
_Avoid_: Suspended provider, closed, offline

### Purchases

**Booking**:
The record that a user intends to pay for, or has paid for, travel inventory. It exists in exactly two kinds.
_Avoid_: Order, purchase, transaction

**Flight booking**:
A booking of one or more flight segments, with passengers.
_Avoid_: Flight reservation, ticket

**Hotel booking**:
A booking of one or more rooms for a stay, with guests.
_Avoid_: Hotel reservation, stay, accommodation booking

**Reservation**:
The workbook's word for a hotel booking. Use it only when quoting the requirements.
_Avoid_: Using "reservation" for flights, or as a synonym for booking in general

**Hold**:
A temporary claim on inventory that expires unless the booking is paid for. A hold is a state of a booking, not a separate thing.
_Avoid_: Lock, reserve, cart

**Segment**:
One flight leg of a flight booking. A round trip is one booking with two segments, not two bookings.
_Avoid_: Leg, hop, trip

**Passenger**:
A person travelling on a flight booking.
_Avoid_: Traveller, customer

**Guest**:
A person occupying a room on a hotel booking.
_Avoid_: Occupant, visitor

### Supply

**Provider**:
An airline or a hotel. The platform does not own either.
_Avoid_: Vendor, supplier, partner

**Moderator**:
A user bound to exactly one provider, who maintains that provider's catalogue.
_Avoid_: Manager, owner, admin

**Inventory**:
The capacity that can be sold: seats in a cabin, and room-nights of a room.
_Avoid_: Stock, availability

**Room-night**:
One room occupied for one night. A stay of three nights across two rooms is six room-nights.
_Avoid_: Booking night, night

**Availability window**:
A moderator-defined, non-overlapping date range in which a room can be sold (HTL-04).
_Avoid_: Availability, open dates

**Blocked range**:
A date range a moderator has suppressed without removing the room (HTL-06). It is not a status, and it carries a reason.
_Avoid_: Blackout, closed dates, unavailable

**Reference data**:
The read-only datasets the platform is seeded with: countries, cities, airports, attractions, currencies.
_Avoid_: Lookup tables, master data, seed data

**Cancellation tier**:
One threshold-and-percentage rule in a provider's cancellation policy. The refund uses the tier with the highest days-before that does not exceed the days remaining; when no tier applies, the refund is 0% (FLT-09, HTL-10).
_Avoid_: Refund bracket, penalty rule, fee schedule

### Planning

**Itinerary**:
A user's day-by-day travel plan. Private by default; its visibility may be set to Public, which makes it read-only to other users (ITN-20). "Published" is not a state an itinerary has.
_Avoid_: Trip plan, schedule, route, published itinerary

**Day**:
One dated entry of an itinerary, in order, always with a city.
_Avoid_: Stop, leg

**Activity**:
A free-form entry on a day, optionally timed and costed. It is not a catalogue item and does not reference an attraction.
_Avoid_: Event, attraction, excursion

**Budget entry**:
A planned cost on a day, in a currency from the supported list.
_Avoid_: Expense, cost line

**Transport cost**:
An intercity cost recorded against an itinerary, separate from flights booked through the platform.
_Avoid_: Travel cost, transfer

### State

**Booking status**:
One of Pending Payment, Confirmed, Completed, Expired or Cancelled. These are the only statuses, and the only transitions are Pending Payment to Confirmed, Pending Payment to Expired, Confirmed to Completed, and Confirmed to Cancelled.
_Avoid_: Paid, active, closed, finished

**Upcoming**:
A view, not a status: a flight or hotel booking that is Confirmed or Pending Payment with a future date.

**Past**:
A view, not a status: a booking that is Completed or Expired.

**Hidden**:
Content a moderator or admin has withheld. Visible to its author and to admins, and to nobody else.
_Avoid_: Removed, unpublished, flagged

**Deleted**:
Content that is gone. A deactivated account's comments and reviews are shown as "Deleted user", which is not the same as the content being deleted.
_Avoid_: Removed, hidden

**Interaction score**:
Likes plus comments on a published post. The order of search results, never a user-facing number.
_Avoid_: Popularity, engagement, rank

**Notification**:
An in-app record for one user: unread count, list, mark as read. Mandatory (GEN-01).
_Avoid_: Alert, message

**Email notification**:
Delivery of the same event by email over SMTP. Optional, bonus only (GEN-01-B), and never a dependency of a mandatory flow.
_Avoid_: Notification, mailer, email alert
