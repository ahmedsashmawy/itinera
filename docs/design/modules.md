# Module design — Milestone 1

Four modules carry the depth in this milestone, on one shared primitive; the other twelve feature modules are thin on purpose. This file states what each interface must guarantee, so that all eight owners implement one behaviour once.

It adds no endpoints, no fields and no rules. Where it disagrees with section 7 of the plan, with section 8, or with `docs/api-conventions.md`, those win and the difference is a bug. Section 7 is the shared contract; this file is the module interface reference for the owner who works on the module.

## 1. Where the depth is

| Module | Owner | Why it earns its keep |
|---|---|---|
| Inventory — flight | P4 (P3's capacity edit calls `changeCapacity`) | the seat arithmetic, guarded in the query, in one place |
| Inventory — room | P6 | `room_nights` rows, the hold race and the definition of "occupied" |
| Payments transitions | P7 | the state machine every confirm, expire, cancel and webhook goes through |
| PdfDocument | P4 (P5 reuses it for ITN-28) | FLT-23 and ITN-28 share one renderer |
| TransactionRunner | P1 | every inventory write crosses it, and it is the only place a session is opened |

Inventory is a module inside the flights and hotel verticals, not a new top-level folder: it has its own interface even where it shares a directory with a controller. The remaining modules — auth, users, admin, reference, airlines, flights, hotels, blog, itineraries, notifications, media, audit — are thin: a controller, DTOs and an adapter over the collections. A rule that two of them need does not live in either controller; it moves into the module that owns the concept. Media is a deliberately small adapter: magic-byte validation, the count cap and a URL are its whole job.

## 2. TransactionRunner (P1)

```ts
run<T>(fn: (session: ClientSession) => Promise<T>): Promise<T>
```

- Retries exactly what the driver's `withTransaction` retries, `TransientTransactionError` and `UnknownTransactionCommitResult`, and nothing else. The callback is re-run whole, so it must be safe to re-run: no sends, no Stripe calls, no writes outside the session.
- The session is passed to the callback and down to every adapter as a **required** argument. No module opens its own session.
- A guard that finds nothing must throw the typed failure. Returning `null` commits an empty transaction and reads as success — that is the bug the plan's 8.0 exists to prevent.

Deletion test: remove it and every inventory path opens its own session and invents its own retry, so "transactional inventory" becomes eight interpretations.

## 3. Inventory — flight (P4)

```ts
reserve(bookingId, lines: { flightId, cabinId, count }[], session): Promise<void>
confirm(bookingId, session): Promise<void>
release(bookingId, session): Promise<void>
changeCapacity(flightId, cabinId, newCapacity, session): Promise<void>
```

Interface facts:

- **All lines or none.** A round trip takes two holds in one transaction; a failure on the second must leave the first untouched, which means the counter updates are the only side effects in the callback.
- **The guard is in the query**, not in a read-then-write: `cabins: { $elemMatch: { _id: cabinId, available: { $gte: n } } }` plus `status: "scheduled"` and `departureUtc: { $gt: now }`. `arrayFilters` only selects elements and would return the document unchanged.
- **Failure is typed, and disambiguated inside the module:** `FLIGHT_NOT_BOOKABLE` (unknown flight, or status not Scheduled), `FLIGHT_DEPARTING` (departure within the cron's one-minute lag), `INSUFFICIENT_SEATS` (otherwise). The disambiguating read happens only after a null result, inside the same session.
- **The booking is inserted first, the counters move second**, in one transaction. `heldSeats` is written by `reserve` from the request and is the only record `release` reads; nobody recomputes what was taken.
- **`confirm` guards `held >= n` as well as `_id`**, applies `held -= n` per line, and asserts `modifiedCount` equals the number of lines. A zero or partial match aborts the transaction; a silent zero commits. A double confirm therefore cannot drive `held` negative.
- **`release` follows the booking's state**, so one function covers both directions: a booking whose `held` is true returns held seats (`available += n`, `held -= n`); a Confirmed booking returns sold seats (`available += n`). Both set `held = false`, which is what makes the sweep's second pass a no-op.
- **`changeCapacity` is the one read-then-write, so it is optimistic inside the transaction:** read the cabin, match on its current `capacity` so a concurrent edit aborts, and reject with `CAPACITY_BELOW_BOOKED` when the delta would drive `available` below zero. One `$inc` of both fields.
- **`booked` is derived, never stored** (plan 5: the cabin has no `booked` field). The invariant is `available + held <= capacity` with neither value negative, after every transition, and `booked := capacity - available - held` is what the reconciliation job and the e2e assert recompute from the Confirmed bookings.
- Seat maps (FLT-28, bonus) read the `seats` collection, which stores assignments only; `release` deletes them.

## 4. Inventory — room (P6)

```ts
reserve(bookingId, stays: { roomId, from, to }[], session): Promise<void>
confirm(bookingId, session): Promise<void>
release(bookingId, session): Promise<void>
availableRooms(hotelId, from, to, guests, session): Promise<Room[]>
```

- **Dates expand inside the module.** The caller passes a range; the module owns the night arithmetic, including a stay of zero nights.
- **`reserve` deletes lapsed held rows for the target keys, then inserts the new held rows, in that order and in the caller's transaction.** The unique index `{roomId, date}` is what makes two parallel holds impossible: a duplicate key aborts the transaction and becomes `ROOM_UNAVAILABLE`, and the booking inserted by the caller rolls back with it.
- **`confirm`** flips the booking's rows from `held` to `booked`, unsets `expiresAt`, and asserts the updated count equals the number of nights the booking covers before it commits.
- **`release` deletes rows, not state:** the `held` rows of a booking that expired, or every row of a booking that is Confirmed and cancelled. Cancelling a reservation is the only path that deletes a `booked` row, and it happens in the same transaction as the status change, so the rooms return to search.
- **No TTL index.** A TTL deletes a held row slightly before the sweep marks the booking Expired, and a late webhook would then confirm a stay whose inventory is gone. The sweep calls `release`.
- **`availableRooms` defines "occupied" for everyone**: a row occupies its room when `state` is `booked`, or when it is `held` and `expiresAt` is still ahead. Search (HTL-11/12) and the availability view (HTL-08) both call it; neither re-implements the rule, and a room free on three of four nights is not free.

## 5. Booking orchestration (P4 flight, P6 hotel)

`flight-bookings` and `hotel-bookings` own **the order**, not the arithmetic:

1. `reserve` — creates the Pending Payment booking and takes the inventory in the same transaction;
2. policy read (`GET /api/bookings/:type/:id/policies`), then `POST /api/bookings/:type/:id/accept-policies` writes the timestamp and `policyVersion`;
3. `POST /api/payments` creates the PaymentIntent once, against a booking whose passengers or guests and total are already snapshotted;
4. on the webhook, `confirm` plus the status transition;
5. on expiry, cancel the intent, then `release` plus the transition.

`POST /api/flight-bookings` completes a live flight hold (`POST /api/flight-bookings/hold`) by attaching passengers and baggage and snapshotting the total (without a live hold it throws `NO_HOLD`; a lapsed hold throws `HOLD_EXPIRED`). `POST /api/hotel-bookings` creates the hold, reserves `room_nights`, and snapshots the rooms and total in one transaction (on conflict it throws `ROOM_UNAVAILABLE`). Neither creates an intent or stores policy acceptance, because PAY-02 and PAY-01 own both. Acceptance exists before any intent does, and payment is refused until it does: `POLICY_NOT_ACCEPTED`. These are the interface's ordering facts, not controller checks. A failed payment changes nothing and the user retries until the hold expires; only expiry releases inventory (PAY-01).

## 6. Payments transitions (P7)

```ts
apply(event: StripeEvent, session): Promise<"applied" | "duplicate" | "moved">
transition(ref: BookingRef, to: Status, session): Promise<"applied" | "moved">
```

- Both funnel into one conditional update, `{ _id, status: from }`, with the counter work in the same session. No caller writes a booking status directly.
- **`duplicate` is decided by the unique index, not a read-then-insert:** the `webhook_events` row (`stripeEventId` unique) is written inside the transition's transaction, and a duplicate-key error means the event was already processed. The endpoint answers 200 and does nothing else. The same row rolls back if the transition fails, so a genuine retry still processes.
- **`moved` means the conditional update matched zero documents because the state already changed.** It is not an error on the webhook path: a booking that expired before a late payment is refunded automatically on this path, recorded and notified, and Stripe still receives 200. On a user-facing transition it becomes 409 with `details: [{ currentStatus }]`.
- **An event that changes no state changes nothing.** A failed payment is recorded in `webhook_events` and answered 200; it does not cancel the booking and does not release inventory, because PAY-01 lets the user retry until the hold expires.
- Only these transitions exist in this module: `pending_payment -> confirmed`, `pending_payment -> expired`, `confirmed -> cancelled`, `confirmed -> completed`. The last is triggered by the scheduler — check-out in the hotel's zone (HTL-23), departure for flights (ADR-0007) — and still comes through here, so the conditional update lives in one place.
- One PaymentIntent per booking; retry reuses it. Expiry cancels the intent before releasing inventory. Each refund row carries its own `currency`.

## 7. PdfDocument (P4)

```ts
eTicket(booking): Promise<Buffer>
itinerary(itinerary): Promise<Buffer>
```

Two document builders over one renderer. The routes return the bytes with `Content-Type` and `Content-Disposition`, no `{data, meta}` envelope, and the standard error body when they fail. FLT-23 is mandatory, ITN-28 is bonus, and the bonus must not add a second renderer.

## 8. Two interfaces that must not stay stringly typed

`notify(userId, type, payload)` and `record(actorId, action, targetType, targetId, metadata)` are the plan's weakest interfaces, because `type`, `payload` and `action` are free strings. Close them:

- `type` is exactly these six literals: `booking_confirmed`, `booking_cancelled`, `refund_issued`, `schedule_changed`, `account_suspended`, `provider_deactivated`. `payload` is `{ reference?, bookingType?, bookingId?, status?, amountMinor?, effectiveDate? }` — no other keys.
- `action` is exactly these six literals: `account_suspended`, `content_deleted`, `provider_deactivated`, `moderator_created`, `admin_password_reset`, `report_decided`. `metadata` is a flat JSON object of primitives and never carries a secret.
- A new type or action is a change to this file and a PR Sayed sees. Any code path that needs a seventh event is describing a requirement that does not exist.

`NotificationWriter` writes the in-app row and queues the email; the email channel is inside the module, and GEN-01-B must not change the interface.

## 9. Who decides the HTTP status

Modules raise typed failures carrying a code and `details`. `ErrorFilter` is the only place a status and an envelope are chosen; no controller builds an error body and no module knows about HTTP. The full code list is `api-conventions.md` section 6; this table only says which module raises what.

| Code | Status | Raised by |
|---|---|---|
| `INSUFFICIENT_SEATS` | 409 | flight inventory |
| `FLIGHT_NOT_BOOKABLE` | 409 | flight inventory |
| `FLIGHT_DEPARTING` | 409 | flight inventory |
| `CAPACITY_BELOW_BOOKED` | 409 | flight inventory, `changeCapacity` |
| `ROOM_UNAVAILABLE` | 409 | room inventory |
| `NO_HOLD`, `HOLD_EXPIRED` | 409 | booking orchestration |
| `POLICY_NOT_ACCEPTED` | 409 | booking orchestration, before any intent exists |
| `PROVIDER_DEACTIVATED` | 409 | booking orchestration, from the provider's `isActive`, before `reserve` |
| `DUPLICATE` | 409 | any unique index a module writes |
| `NOT_FOUND` | 404 | any module reading an id that is absent or not the caller's |

Every other code in that section belongs to a thin module or to the auth guard; `VALIDATION_FAILED` is the only one raised before a module is reached.

## 10. Test surface

Callers and tests cross the same seam. Two layers, both required:

- **Module tests, written first**, call these interfaces directly: 21 parallel `reserve` calls on five seats; the invariant `available + held <= capacity` after `confirm`, after expiry and after a cancel; `release` freeing exactly what `heldSeats` records; `availableRooms` ignoring a lapsed hold; `apply` returning `duplicate` for a replayed event and `moved` for a late payment; `changeCapacity` refusing a reduction below sold seats.
- **The Wednesday gate specs (plan 4.1) go through HTTP** on `travel_e2e` and are hand-owned, not regenerated per branch: if each developer writes their own version, "green" means eight different things.

Unit tests underneath both cover tier selection, minor-unit conversion per currency, and night expansion.

## 11. What not to build

- **No repository per collection.** One adapter per seam is enough. The plan's "inventory repositories" are these two adapters, not sixteen. A repository interface with a single implementation is a hypothesis, not a seam.
- **No shared Inventory interface** across flight and room. Their inputs differ in shape and their failures differ in meaning; what they share is the transaction primitive and the invariant test, not a type.
- **No generic CRUD base class.** Sixteen modules averaging seven endpoints do not repay it, and it hides which module owns which rule.
- **No event bus, no per-module exception filter, no second PDF renderer.**
