# Itineraries — aggregate shape and recalculation rule (P8, Gate A)

> Owner: P8 (Tala). Requirement IDs: ITN-01/03/05/07/08/09/10/12/14/16/18/20/21/25/26, bonus ITN-27.
> This document fixes the aggregate shape and the single recalculation rule before handler code is written.
> Sources: `docs/design/data-model.md` §18 & §20, `docs/PLAN.md` §7 and §8.9, `docs/api-conventions.md`, `docs/plan/P8.md`.
> Where this document differs from those sources, the sources win and the difference is a bug.
>
> Revised 18/11 to match `PLAN.md` §7 as merged in PR #110 (`25feaa0`): read responses return `cityGroups` with `groupIndex`/`fromDate`/`toDate`/`dayIds`/`subtotalByCurrency`, and ITN-25 selects a group with `?groupIndex=&guests=&rooms=`. The earlier `groups`/`startDate`/`endDate`/`checkOut`/`subtotalMinor` shape is withdrawn.

## 1. The aggregate

Everything a traveller edits — days, activities, budgets, transport costs and linked bookings — lives **inside one `itineraries` document**. Child updates use positional operators on embedded `_id`s, which is why the multikey indexes in §4 are mandatory: without them a child update is a collection scan.

Two small reference collections sit outside the aggregate and are consumed, never duplicated:

- `exchange_rates` (§18, owned by P1) — the one daily FX cache. P8 reads it; it does not build a second cache.
- `Countries.csv` / `Cities.csv` — the seeded country and city lists. `countries[]` and `days[].cityId` must be codes from these.

### Schema (from data-model.md §20)

| Field | Type | Required | Constraint |
|---|---|---|---|
| `userId` | ObjectId → users | yes | owner; every private read/write checks it |
| `title` | string | yes | ≤ 100 chars |
| `countries` | string[] | yes | ≥ 1 code from `Countries.csv` |
| `startDate` | `YYYY-MM-DD` | yes | calendar date, no zone; anchor for all day dates |
| `visibility` | enum `private` \| `public` | yes | default `private` |
| `version` | integer | yes | starts at 1; reorder guard, mismatch → 409 `VERSION_CONFLICT` |
| `days` | array\<object> | yes | ≤ 60; see §2 |
| `transportCosts` | array\<object> | yes | see §3 |
| `sourceItineraryId` | ObjectId → itineraries | no | set only on clones |
| `sourceAuthorId` | ObjectId → users | no | set only on clones; attribution survives source deletion |
| `isHidden` | boolean | yes | default `false`; public search excludes hidden |
| `createdAt`, `updatedAt` | Date (UTC) | yes | `updatedAt` drives "most recently updated first" (ITN-03) |

### Embedded day shape

```
days[]: {
  _id: ObjectId,
  order: integer,          // 1-based, contiguous after every mutation
  cityId: string,          // required, from Cities.csv (ITN-09)
  notes?: string,
  activities: [{
    _id: ObjectId, name: string, description: string,
    time?: string,         // HH:mm
    costMinor?: integer,   // may be absent
    currency?: string,     // supported code
    images?: string[]      // via P2 media service (ITN-12)
  }],
  budgets: [{
    _id: ObjectId,
    category: enum(food | accommodation | in_city_transport | activities),
    amountMinor: integer ≥ 0,
    currency: string       // supported code
  }],
  linkedBookings: [{        // bonus ITN-27
    _id: ObjectId,
    bookingType: enum(flight | hotel),
    bookingId: ObjectId,
    amountMinor: integer ≥ 0,
    currency: string
  }]
}
```

### Transport cost shape

```
transportCosts[]: {
  _id: ObjectId,
  mode: string,            // 1–50 chars, trimmed
  fromCityId: string, toCityId: string,
  amountMinor: integer ≥ 0, currency: string,
  dayId: ObjectId          // the day this cost is attached to
}
```

## 2. Derived values — never stored

The plan's rule: **do not store derived totals that can disagree with the entries.** `dayDate`, city groups and every total are computed on read by the recalculation function and returned in the response; they are not fields in the document. `order` *is* stored, because add/delete/reorder rewrite it and the version guard depends on it.

- `dayDate = startDate + (order − 1)` calendar days. Itinerary days are calendar dates with no zone (§7).
- **City group** (ITN-09): a maximal run of consecutive days with the same `cityId`. Every read returns `cityGroups`, and each group is `{ groupIndex, cityId, fromDate, toDate, dayCount, dayIds, subtotalByCurrency }` — the shape fixed in `PLAN.md` §7 and used by ITN-25 as `?groupIndex=`. `fromDate` is the first `dayDate`, `toDate` the last, `dayIds` the days in the run, and `subtotalByCurrency` is the group's planned subtotal **per currency, unconverted** (§5). Reordering can split or merge groups, so groups are always recomputed, never cached.
- **Budget totals** (ITN-14/16/18): computed, see §5.

## 3. The one recalculation function

`recalculate(itinerary) → ComputedItinerary` is the single source of truth for numbering, dates, grouping and totals. It is **pure** (no database writes) and is called by:

- add day (ITN-05), delete day (ITN-07), reorder days (ITN-08) — to produce the response and validate the result;
- every read of an itinerary (ITN-03, ITN-21) — to build the returned view;
- budget and transport mutations (ITN-14/16) and link booking (ITN-27) — to recompute totals.

There is exactly one implementation. Delete/reorder do not each invent their own renumbering.

```
function recalculate(doc):
  assert doc.days.length <= 60
  sorted = sort doc.days by order
  assert sorted has contiguous order 1..N          // invariant after any mutation

  for each (day, index) in sorted:
    day.dayDate = addCalendarDays(doc.startDate, index)   // startDate + index

  cityGroups = []                                    // ITN-09
  for each consecutive run of equal cityId in sorted:
    cityGroups.push({
      groupIndex: run index in this list,             // stable for ?groupIndex=
      cityId,
      fromDate: run[0].dayDate,
      toDate: run[last].dayDate,                      // check-out = toDate + 1 day (ITN-25)
      dayCount: run.length,
      dayIds: run.map(day => day._id),
      subtotalByCurrency: { [code]: minor units }     // budgets + activity costs, unconverted
    })

  totals = computeBudgets(doc)                       // §5
  return { ...doc, days: sorted, cityGroups, totals }
```

### Mutation rules that call it

- **Add day (ITN-05):** reject if length would exceed 60; assign `order = N + 1`; call `recalculate`.
- **Delete day (ITN-07):** confirmation required; pull the day, renumber survivors to 1..N−1, call `recalculate`. Clones made from other users are unaffected by a source deletion (ITN-01).
- **Reorder (ITN-08):** `{ targetDayId, newOrder }` plus `version`. If `version !== doc.version`, throw 409 `VERSION_CONFLICT` before any write. Move the day, renumber 1..N, increment `version`, call `recalculate`. "Reorder recalculates dates, numbering and budget totals" (P8 §6).

## 4. Indexes — not optional

`{userId, updatedAt}`, `{visibility, startDate}`, `{days._id}`, `{days.activities._id}`, `{days.budgets._id}`, `{transportCosts._id}`.
The four multikey indexes on embedded `_id`s are what make child updates indexed rather than collection scans (P8 §7 "Widths").

## 5. Budget totals and FX (ITN-14, ITN-16, ITN-18)

`computeBudgets(doc, displayCurrency, rates)` composes the total from three sources — never from a stored sum:

1. **Budget entries** — every `days[].budgets[]`, grouped by `category` and by day.
2. **Activity costs** — every `days[].activities[].costMinor`, folded into the `activities` category (ITN-14).
3. **Intercity transport** — every `transportCosts[]`, counted **only in the grand total**, not in any category or day subtotal (P8 §7).

The response labels **planned vs actual**: budget entries are planned, linked booking amounts (ITN-27) are actual.

**Conversion is read-time only.** Convert each entry from its own `currency` into the user's preferred display currency (`ACC-09`) using the rate cached in `exchange_rates`:

- Read the latest cached row `{date: <latest cached date>, base: <platform currency, USD>}` from P1's `FxService` snapshot and compute the cross-rate `rates[displayCurrency] / rates[from]` (via `crossRate`).
- Convert in **minor units using the per-currency exponent** (JPY = 0 decimals, most others = 2). Convert amount → major with the source exponent, multiply by rate, convert to minor units in the display currency with that exponent. **A fixed ×100 is the JPY bug and is forbidden** (api-conventions §2).
- Return the **rate date** in the response (ITN-18: "show the rate date").
- **Fallback:** if the provider is unavailable, use the last cached row; if no usable rate exists, mark the conversion **unavailable** in the response rather than inventing one. Never return a made-up number.
- Reject an unsupported code with 400 `INVALID_CURRENCY` (api-conventions §6). Booking prices are **never** converted (PAY-04).
- P8 consumes P1's cache; it does not fetch FXRatesAPI itself and does not convert on write.

**Group subtotals are the exception to conversion.** `cityGroups[].subtotalByCurrency` in §2 is deliberately left in each entry's own currency (one key per currency present in the run, in that currency's minor units) — a city group is the unit a hotel or flight search prices against, so collapsing it into the display currency first would hide what the traveller is actually budgeting in. It sums the same entries as `totals.byCategory` (budget entries and activity costs, transport excluded), so the two always reconcile; `totals` remains fully converted and carries `rateDate` and `conversionAvailable`.

## 6. Visibility, public search and clone (ITN-20, ITN-21)

- Private by default. Private detail/read returns **403 for another user** (`FORBIDDEN`); the service enforces it, never the UI.
- Public itineraries appear in search only when `visibility = public`, `isHidden = false`, and the owner is active.
- Public search matches keyword on title / country / city and filters by duration (min/max days) and by country or city; page size 10, `{data, meta}` envelope.
- Public detail is **read-only** to non-owners and sets no cookie.
- **Clone:** a registered user may clone a public itinerary. The clone copies every day, activity and budget, is **private**, credits the original author via `sourceAuthorId` / `sourceItineraryId`, and is **independent** — later edits or deletion of the source do not touch it.

## 7. Route order (§8.9 — matches NestJS declaration order)

Register literal segments before parameterised siblings, or `ParseObjectIdPipe` consumes the literal:

```
POST   /api/itineraries
GET    /api/itineraries
GET    /api/itineraries/public/search      ← before /public/:id and /:id
GET    /api/itineraries/public/:id
GET    /api/itineraries/:id
PATCH  /api/itineraries/:id
DELETE /api/itineraries/:id
POST   /api/itineraries/:id/clone
POST   /api/itineraries/:id/days
PATCH  /api/itineraries/:id/days/reorder   ← before /days/:dayId
DELETE /api/itineraries/:id/days/:dayId
...
GET    /api/itineraries/:id/budget-summary
GET    /api/itineraries/:id/hotels          (ITN-25, ?groupIndex=&guests=&rooms=1, thin caller of P6)
GET    /api/itineraries/:id/flights         (ITN-26, thin caller of P3/P4)
GET    /api/reference/exchange-rates        (ITN-18, reads P1 cache)
```

ITN-25 takes `?groupIndex=&guests=&rooms=` (default 1) and resolves the group from the itinerary's own `cityGroups`; it derives hotel check-in from that group's `fromDate` and check-out from `toDate + 1 day` (the stay is `[checkIn, checkOut)`), then calls P6's `GET /api/hotels/search`. It does not reimplement search. ITN-26 calls P4's `GET /api/flights/search` with origin, first-day city's airports (from P3's `GET /api/airports`), outbound = `startDate`, return = last `dayDate`.

## 8. Validation limits (ITN-01/05/09)

`title ≤ 100`; `countries ≥ 1` seeded code; `≤ 60` days; every day has a `cityId` from `Cities.csv`; budget `amountMinor ≥ 0`; private by default. Reject unknown fields with 400 `VALIDATION_FAILED`.

## 9. Open items resolved

- `dayDate`, groups and totals are derived on read, not stored → no disagreeing derived fields.
- Attribution on clone is stored as ids, so it survives source deletion.
- Reorder uses `version`, mismatch is 409 `VERSION_CONFLICT`, not a silent resort.
- One FX cache (P1's), read-time conversion, per-currency exponent, rate date in the response.
- The city-group shape is the one `PLAN.md` §7 now fixes (`cityGroups`, `groupIndex`), so ITN-25 and the read endpoints cannot drift apart; group subtotals stay per currency because the group is a search input, not a displayed total.
