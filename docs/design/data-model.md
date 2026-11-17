# Data model - Milestone 1

This file is the shared MongoDB document model for Milestone 1. It records every collection `PLAN.md` section 5 names, in the plan's order, with the fields the plan fixes, the indexes it lists, the lane that owns each schema, the lanes that write it, and the transaction boundaries from `PLAN.md` section 8. `PLAN.md` section 5 wins any difference; where this file and the plan disagree, the plan is right and the difference is a bug. Changes to this file need the same review rule as `docs/api-conventions.md`: a PR that touches only this file, acknowledged by all eight owners in that PR. This file does not restate the endpoint contract in `PLAN.md` section 7 or the module interfaces in `docs/design/modules.md`.

Conventions used in the field tables: `_id` is implicit except where `PLAN.md` fixes it (`airports`, `attractions`); `__v` is not listed. `*At` is a UTC `Date`; `*Minor` is an integer in minor units; `*Id` is an `ObjectId` reference unless the target is a CSV-keyed reference collection; `x | null` means the field is absent or null. Enums use the wire tokens in `docs/api-conventions.md` section 9 and `docs/design/modules.md` section 8. A shape or value that `PLAN.md` does not fix is marked `OQ-n` and explained under **Open questions**; it is not guessed here. `(lead decision)` marks a shape approved by the project lead on 17/11 where `PLAN.md` section 5 is silent.

## 1. users

Accounts, profile, role, moderator binding and login state.

| Field | Type | Required | Constraint |
|---|---|---|---|
| name | string | required | non-empty |
| email | string | required | unique, stored lowercased |
| passwordHash | string | required | argon2 hash |
| phone | string | optional | - |
| preferredCurrency | string | required | code from `Countries.csv`; defaults to `PLATFORM_CURRENCY` |
| role | enum(user, moderator, admin) | required | - |
| providerType | enum(airline, hotel) | optional | required for a moderator; forms exactly one provider pair with `providerId` |
| providerId | ObjectId (ref airlines or hotels) | optional | required for a moderator; matches `providerType` |
| status | enum(active, suspended, deactivated) | required | - |
| mustChangePassword | boolean | required | default false |
| consentAcceptedAt | Date (UTC) | required | ACC-01 consent |
| emailVerifiedAt | Date (UTC) | optional | absent until verified |
| failedLoginAttempts | integer | required | >= 0, default 0 |
| lockedUntil | Date (UTC) | optional | absent unless locked |
| createdAt | Date (UTC) | required | - |
| updatedAt | Date (UTC) | required | - |

Indexes: `{email} unique, {role, status}`.

Schema owner: P1. Writers: P1, P2. Writing requirements: ACC-01, ACC-02, ACC-04, ACC-05, ACC-07, ACC-07a, ACC-08, ACC-09, ACC-12, ACC-13, ACC-15, ACC-16.

## 2. sessions

One row per login session; the guard reads it on every request and refresh rotates its jti hash.

| Field | Type | Required | Constraint |
|---|---|---|---|
| userId | ObjectId (ref users) | required | - |
| refreshJtiHash | string | required | hash of the current refresh jti; rotation replaces it |
| lastActivityAt | Date (UTC) | required | written at most once per 60 seconds |
| expiresAt | Date (UTC) | required | TTL; refresh lifetime is 7 days |
| revokedAt | Date (UTC) | optional | absent while active |
| ip | string | optional | OQ-4 |
| userAgent | string | optional | OQ-4 |

Indexes: `{userId, revokedAt}, TTL {expiresAt}`.

Schema owner: P1. Writers: P1, P2. Writing requirements: ACC-04, ACC-05, ACC-06, ACC-07, ACC-07a, ACC-08, ACC-12, ACC-15, ACC-16, ACC-19.

## 3. email_verifications

Single-use email verification tokens.

| Field | Type | Required | Constraint |
|---|---|---|---|
| userId | ObjectId (ref users) | required | - |
| tokenHash | string | required | unique; hash only |
| expiresAt | Date (UTC) | required | 24-hour link |
| usedAt | Date (UTC) | optional | absent until used |

Indexes: no index specified (OQ-1). `PLAN.md` section 5 says `tokenHash` unique and TTL, but the section 5 index table lists no index for this collection.

Schema owner: P1. Writer: P1. Writing requirements: ACC-01, ACC-02.

## 4. password_reset_tokens

Single-use password reset tokens, superseded by a newer request.

| Field | Type | Required | Constraint |
|---|---|---|---|
| userId | ObjectId (ref users) | required | - |
| tokenHash | string | required | unique; hash only |
| expiresAt | Date (UTC) | required | 30 minutes |
| usedAt | Date (UTC) | optional | absent until used |
| supersededAt | Date (UTC) | optional | absent unless a newer request invalidated it |

Indexes: no index specified (OQ-1). `PLAN.md` section 5 says TTL, but the section 5 index table lists no index for this collection.

Schema owner: P1. Writer: P1. Writing requirement: ACC-07.

## 5. airlines

Airline profile, baggage defaults and cancellation policy.

| Field | Type | Required | Constraint |
|---|---|---|---|
| name | string | required | non-empty |
| code | string | required | unique |
| logoUrl | string (URL) | optional | - |
| isActive | boolean | required | default true |
| baggagePolicy | object | required | `{freeBags: int >= 0, maxBagKg: int > 0, extraBagPriceMinor: int > 0, maxExtraBags: int >= 0}`; defaults copied into a cabin at creation (OQ-2) |
| cancellationTiers | array<object> | required | `[{daysBefore: int >= 0 unique, refundPercent: int 0-100}]`; selection rule FLT-09 |
| policyVersion | integer | required | starts at 1; increments on every policy write |

Indexes: no index specified (OQ-1). The field constraint `code unique` is not in the section 5 index table (OQ-1).

Schema owner: P3. Writers: P3, P2. Writing requirements: FLT-01, FLT-04, FLT-08, FLT-09, ACC-15, GEN-08.

## 6. airports

Read-only IATA airport reference, including the only IANA zone source for flights.

| Field | Type | Required | Constraint |
|---|---|---|---|
| _id | string (IATA) | required | from `Airports.csv` |
| name | string | required | - |
| cityId | string | required | from `Cities.csv` |
| countryCode | string | required | from `Countries.csv` |
| timeZone | string (IANA) | required | from `Airports.csv` |

Indexes: no index specified (OQ-1). `_id` is the primary key.

Schema owner: P3. Writer: P1 (seed script only; no runtime writer). Writing requirement: FLT-02 (seed).

## 7. flights

Flight schedule and per-cabin inventory counters.

| Field | Type | Required | Constraint |
|---|---|---|---|
| airlineId | ObjectId (ref airlines) | required | - |
| flightNumber | string | required | unique per airline per departure date (validation) |
| departureAirportId | string (ref airports._id) | required | - |
| arrivalAirportId | string (ref airports._id) | required | different from departure |
| departureUtc | Date (UTC) | required | - |
| arrivalUtc | Date (UTC) | required | after departure |
| durationMin | integer | required | > 0 |
| status | enum(scheduled, departed, cancelled) | required | - |
| cabins | array<object> | required | at least one; `[{_id: ObjectId, cabinClass: enum(economy, premium_economy, business, first), capacity: int > 0, available: int >= 0, held: int >= 0, priceMinor: int > 0, freeBags: int >= 0, maxBagKg: int > 0}]`; each class at most once |

Indexes: `{airlineId, flightNumber, departureUtc}`, `{departureAirportId, arrivalAirportId, status, departureUtc}`, `{status, departureUtc}`.

Schema owner: P3. Writers: P3, P4. Writing requirements: FLT-03, FLT-04, FLT-05, FLT-06, FLT-12, FLT-22, FLT-23, FLT-26, FLT-27, FLT-30.

## 8. seats

Assigned seats only; unassigned seats are generated from cabin capacity.

| Field | Type | Required | Constraint |
|---|---|---|---|
| flightId | ObjectId (ref flights) | required | - |
| cabinId | ObjectId (ref flights.cabins._id) | required | - |
| seatNo | string | required | unique per flight and cabin |
| bookingId | ObjectId (ref flight_bookings) | required | - |
| passengerIndex | integer | required | >= 0; index into the booking's passengers |

Indexes: `{flightId, cabinId, seatNo} unique, {bookingId}`.

Schema owner: P3. Writer: P3. Writing requirement: FLT-28 (bonus).

## 9. flight_bookings

Flight booking aggregate: segments, passengers, hold, policy acceptance, payment, cancellation and change state.

| Field | Type | Required | Constraint |
|---|---|---|---|
| reference | string | optional | unique; absent on holds, never null; issued at confirmation (OQ-3) |
| userId | ObjectId (ref users) | required | - |
| type | enum(one_way, round_trip) | required | validated against the segment count: 1 or 2 (lead decision) |
| segments | array<object> | required | `[{flightId: ObjectId, cabinId: ObjectId, cabinClass: enum(economy, premium_economy, business, first), departureUtc: Date, arrivalUtc: Date, priceMinor: int, baggage: {freeBags: int >= 0, maxBagKg: int > 0, extraBagPriceMinor: int > 0, maxExtraBags: int >= 0}}]` (lead decision) |
| passengers | array<object> | required | `[]` at hold; `[{name: string, dob: YYYY-MM-DD, passengerType: enum(adult, child, infant), passportNo: string, extraBags: [{weightKg: int}], feeMinor: int, seatNo: string optional}]` (lead decision for `extraBags`) |
| passengerCounts | object | required | `{adults: int >= 0, children: int >= 0, infants: int >= 0}` at hold; completion validates passengers against it (lead decision) |
| totalMinor | integer | required | computed from fares at hold; overwritten with the final passenger and baggage total at completion (lead decision) |
| status | enum(pending_payment, confirmed, completed, expired, cancelled) | required | - |
| holdExpiresAt | Date (UTC) | required | 10 minutes from hold |
| held | boolean | required | true while counter holds are outstanding; false after confirm or release |
| heldSeats | array<object> | required | `[{flightId: ObjectId, cabinId: ObjectId, count: int}]`; written by reserve and the only record release reads |
| policySnapshot | object | optional | flight shape in OQ-5; absent until acceptance |
| policyAcceptedAt | Date (UTC) | optional | absent until acceptance |
| paymentId | ObjectId (ref payments) | optional | absent until a PaymentIntent exists |
| cancellation | object | optional | `{feeMinor: int, refundPercent: int, refundId: ObjectId optional, at: Date}` |
| changeHistory | array<object> | required | `[]` until a change; `[{at: Date, segments: [{segmentIndex: int, from: object, to: object}], deltaMinor: int, paymentId: ObjectId optional, refundId: ObjectId optional}]` (lead decision) |
| changePending | object or null | optional | `{targets: [{segmentIndex: int, targetFlightId: ObjectId, targetCabinId: ObjectId, count: int}], paymentId: ObjectId optional, expiresAt: Date}`; null when none. `paymentId` is set only for a positive delta (OQ-6) |
| createdAt | Date (UTC) | required | - |
| updatedAt | Date (UTC) | required | - |

Indexes: `{reference} unique, {userId, status, createdAt}, {status, holdExpiresAt}`. The `{reference} unique` row is implemented as a partial unique index over string values only; see OQ-3.

Schema owner: P4. Writers: P4, P3, P7. Writing requirements: FLT-06, FLT-12, FLT-19, FLT-22, FLT-23, FLT-26, FLT-27, PAY-01, PAY-02, PAY-03, GEN-11.

## 10. hotels

Hotel profile, policies, photos and rating aggregates.

| Field | Type | Required | Constraint |
|---|---|---|---|
| name | string | required | non-empty |
| address | string | required | - |
| cityId | string | required | from `Cities.csv` |
| countryCode | string | required | from `Countries.csv` |
| timeZone | string (IANA) | required | airport in the same city, else any airport in the same country, else UTC |
| description | string | optional | - |
| photos | string[] (URL) | optional | - |
| starClass | integer | required | OQ-7 |
| amenities | string[] | optional | - |
| checkInTime | string (HH:mm) | required | set by HTL-09; OQ-8 |
| checkOutTime | string (HH:mm) | required | set by HTL-09; OQ-8 |
| isActive | boolean | required | default true |
| ratingAvg | number | required | >= 0, default 0 |
| ratingCount | integer | required | >= 0, default 0 |
| cancellationTiers | array<object> | required | `[{daysBefore: int >= 0 unique, refundPercent: int 0-100}]`; selection rule FLT-09 |
| policyVersion | integer | required | starts at 1; increments on every policy write |

Indexes: `{cityId, isActive}, {countryCode, isActive}`.

Schema owner: P5. Writers: P5, P2, P6. Writing requirements: HTL-01, HTL-09, HTL-10, HTL-23, ACC-15, GEN-08.

## 11. rooms

Individually bookable room, availability windows and blocked ranges.

| Field | Type | Required | Constraint |
|---|---|---|---|
| hotelId | ObjectId (ref hotels) | required | - |
| roomNumber | string | required | unique per hotel |
| type | string | required | non-empty |
| beds | integer | required | >= 1 |
| maxOccupancy | integer | required | >= 1 |
| pricePerNightMinor | integer | required | > 0 |
| isActive | boolean | required | default true |
| availability | array<object> | required | `[{from: YYYY-MM-DD, to: YYYY-MM-DD}]`; non-overlapping (HTL-04); OQ-9 |
| blocked | array<object> | required | `[{from: YYYY-MM-DD, to: YYYY-MM-DD, reason: string optional}]`; OQ-9 |
| everReserved | boolean | required | default false; set when the room is first held (OQ-10); deletion only while false |

Indexes: `{hotelId, roomNumber} unique, {hotelId, isActive}`.

Schema owner: P5. Writers: P5, P6. Writing requirements: HTL-03, HTL-04, HTL-05, HTL-06, HTL-18.

## 12. room_nights

One row per room per night; the unique key is the hotel inventory lock.

| Field | Type | Required | Constraint |
|---|---|---|---|
| roomId | ObjectId (ref rooms) | required | - |
| hotelId | ObjectId (ref hotels) | required | - |
| date | YYYY-MM-DD | required | - |
| bookingId | ObjectId (ref hotel_bookings) | required | - |
| state | enum(held, booked) | required | - |
| expiresAt | Date (UTC) | optional | present only on held rows; absent on booked rows |

Indexes: `{roomId, date} unique, {hotelId, date, state}`. No TTL, see 8.3.

Schema owner: P6. Writer: P6. Writing requirements: HTL-16, HTL-17, HTL-18, HTL-21, PAY-01.

## 13. hotel_bookings

Hotel reservation aggregate: rooms, stay dates, policy acceptance, payment and cancellation.

| Field | Type | Required | Constraint |
|---|---|---|---|
| reference | string | optional | unique; absent on holds, never null; issued at confirmation (OQ-3) |
| userId | ObjectId (ref users) | required | - |
| hotelId | ObjectId (ref hotels) | required | - |
| rooms | array<object> | required | `[{roomId: ObjectId, roomNumber: string, pricePerNightMinor: int, nights: int, guests: {adults: int >= 0, children: int >= 0}, subtotalMinor: int}]` |
| checkIn | YYYY-MM-DD | required | - |
| checkOut | YYYY-MM-DD | required | after `checkIn` |
| totalMinor | integer | required | - |
| status | enum(pending_payment, confirmed, completed, expired, cancelled) | required | - |
| holdExpiresAt | Date (UTC) | required | 10 minutes from hold |
| policySnapshot | object | optional | hotel shape in OQ-5; absent until acceptance |
| policyAcceptedAt | Date (UTC) | optional | absent until acceptance |
| paymentId | ObjectId (ref payments) | optional | absent until a PaymentIntent exists |
| cancellation | object | optional | `{feeMinor: int, refundPercent: int, refundId: ObjectId optional, at: Date}` |
| completedAt | Date (UTC) | optional | absent until check-out passes in the hotel zone |
| createdAt | Date (UTC) | required | - |
| updatedAt | Date (UTC) | required | - |

Indexes: `{reference} unique, {userId, status, checkIn}, {status, holdExpiresAt}, {hotelId, checkIn}`. The `{reference} unique` row is implemented as a partial unique index over string values only; see OQ-3.

Schema owner: P6. Writers: P6, P7. Writing requirements: HTL-16, HTL-17, HTL-18, HTL-21, HTL-23, PAY-01, PAY-02, PAY-03, GEN-11.

## 14. reviews

One review per completed hotel booking, with one moderator reply.

| Field | Type | Required | Constraint |
|---|---|---|---|
| hotelId | ObjectId (ref hotels) | required | - |
| bookingId | ObjectId (ref hotel_bookings) | required | unique |
| userId | ObjectId (ref users) | required | - |
| rating | integer | required | 1-5 |
| comment | string | optional | <= 1000 characters |
| reply | object or null | optional | `{body: string <= 500, moderatorId: ObjectId (ref users), at: Date}`; at most one |
| isHidden | boolean | required | default false |
| createdAt | Date (UTC) | required | - |

Indexes: `{bookingId} unique, {hotelId, createdAt}`.

Schema owner: P6. Writers: P6, P2. Writing requirements: HTL-23, HTL-26, GEN-10.

## 15. payments

One PaymentIntent record per booking or fare difference.

| Field | Type | Required | Constraint |
|---|---|---|---|
| bookingType | enum(flight, hotel) | required | - |
| bookingId | ObjectId (ref flight_bookings or hotel_bookings) | required | - |
| userId | ObjectId (ref users) | required | - |
| amountMinor | integer | required | > 0 |
| currency | string | required | charged currency; supported code |
| stripePaymentIntentId | string | required | unique |
| status | enum(pending, succeeded, failed) | required | - |
| purpose | enum(booking, fare_difference) | required | - |
| createdAt | Date (UTC) | required | - |

Indexes: `{stripePaymentIntentId} unique, {bookingType, bookingId}`.

Schema owner: P7. Writer: P7. Writing requirements: PAY-01, FLT-27.

## 16. refunds

One refund record per cancellation or negative fare-difference settlement.

| Field | Type | Required | Constraint |
|---|---|---|---|
| paymentId | ObjectId (ref payments) | required | - |
| bookingId | ObjectId (ref flight_bookings or hotel_bookings) | required | - |
| bookingType | enum(flight, hotel) | required | - |
| amountMinor | integer | required | > 0 |
| currency | string | required | refunded currency; supported code |
| stripeRefundId | string | required | unique |
| status | enum(pending, refunded, failed) | required | - |
| reason | string | required | non-empty |
| createdAt | Date (UTC) | required | - |

Indexes: `{bookingId}, {stripeRefundId} unique`.

Schema owner: P7. Writer: P7. Writing requirements: PAY-01, PAY-03, FLT-27.

## 17. webhook_events

Idempotency ledger for Stripe events; the unique `stripeEventId` is the dedupe lock.

| Field | Type | Required | Constraint |
|---|---|---|---|
| stripeEventId | string | required | unique |
| type | string | required | Stripe event type |
| processedAt | Date (UTC) | required | - |
| outcome | enum(applied, moved, ignored) | required | a duplicate is rejected by the unique index and its row is never written (lead decision) |

Indexes: no index specified (OQ-1). The field constraint `stripeEventId unique` is not in the section 5 index table (OQ-1).

Schema owner: P7. Writer: P7. Writing requirements: PAY-01, FLT-27.

## 18. exchange_rates

Daily FX cache; one document per date and base currency.

| Field | Type | Required | Constraint |
|---|---|---|---|
| date | YYYY-MM-DD | required | - |
| base | string | required | currency code (USD) |
| rates | map<string, number> | required | code -> rate |
| fetchedAt | Date (UTC) | required | - |

Indexes: `{date, base} unique`.

Schema owner: P1. Writer: P1. Writing requirement: ITN-18.

## 19. attractions

Seeded attraction reference; no endpoint and no runtime writer.

| Field | Type | Required | Constraint |
|---|---|---|---|
| _id | string (attraction_id) | required | from `Attractions.csv` |
| name | string | required | - |
| cityId | string | required | from `Cities.csv` |

Indexes: no index specified (OQ-1). `_id` is the primary key.

Schema owner: P1. Writer: P1 (seed script only). Writing requirements: none (section 5.1 seed data).

## 20. itineraries

Itinerary aggregate: days, activities, budgets, linked bookings and transport costs.

| Field | Type | Required | Constraint |
|---|---|---|---|
| userId | ObjectId (ref users) | required | - |
| title | string | required | <= 100 characters |
| countries | string[] | required | >= 1 code from `Countries.csv` |
| startDate | YYYY-MM-DD | required | - |
| visibility | enum(private, public) | required | default private |
| version | integer | required | starts at 1; reorder guard |
| days | array<object> | required | at most 60; `[{_id: ObjectId, order: int, cityId: string, notes: string optional, activities: [{_id: ObjectId, name: string, description: string, time: string optional HH:mm, costMinor: int optional, currency: string optional, images: string[] optional}], budgets: [{_id: ObjectId, category: enum(food, accommodation, in_city_transport, activities), amountMinor: int >= 0, currency: string}], linkedBookings: [{_id: ObjectId, bookingType: enum(flight, hotel), bookingId: ObjectId, amountMinor: int >= 0, currency: string}]}]` |
| transportCosts | array<object> | required | `[{_id: ObjectId, mode: string 1-50 chars trimmed, fromCityId: string, toCityId: string, amountMinor: int >= 0, currency: string, dayId: ObjectId}]` |
| sourceItineraryId | ObjectId (ref itineraries) | optional | set only on clones |
| sourceAuthorId | ObjectId (ref users) | optional | set only on clones |
| isHidden | boolean | required | default false |
| createdAt | Date (UTC) | required | - |
| updatedAt | Date (UTC) | required | - |

Indexes: `{userId, updatedAt}, {visibility, startDate}, {days._id}, {days.activities._id}, {days.budgets._id}, {transportCosts._id}`.

Schema owner: P8. Writers: P8, P2. Writing requirements: ITN-01, ITN-05, ITN-07, ITN-08, ITN-10, ITN-12, ITN-14, ITN-16, ITN-20, ITN-21, ITN-27, GEN-10.

## 21. posts

Blog post, tags, images and stored interaction counters.

| Field | Type | Required | Constraint |
|---|---|---|---|
| authorId | ObjectId (ref users) | required | - |
| title | string | required | non-empty |
| body | string | required | non-empty |
| tags | string[] | required | <= 5 entries, each <= 30 characters; bounded array (ADR-0002) |
| images | string[] (URL) | optional | <= 5 (GEN-08) |
| itineraryId | ObjectId (ref itineraries) | optional | - |
| status | enum(draft, published) | required | - |
| likeCount | integer | required | >= 0, default 0 |
| commentCount | integer | required | >= 0, default 0 |
| score | integer | required | `likeCount + commentCount` |
| isHidden | boolean | required | default false |
| createdAt | Date (UTC) | required | - |
| updatedAt | Date (UTC) | required | - |

Indexes: `{status, score, createdAt}, {authorId}, {tags}`.

Schema owner: P7. Writers: P7, P2. Writing requirements: BLG-01, BLG-04, BLG-05, BLG-06, BLG-08, BLG-09, BLG-10, BLG-13, GEN-10.

## 22. comments

Chronological comments on published posts.

| Field | Type | Required | Constraint |
|---|---|---|---|
| postId | ObjectId (ref posts) | required | - |
| authorId | ObjectId (ref users) | required | - |
| body | string | required | 1-500 characters |
| isHidden | boolean | required | default false |
| createdAt | Date (UTC) | required | - |

Indexes: no index specified (OQ-1).

Schema owner: P7. Writers: P7, P2. Writing requirements: BLG-05, BLG-07, GEN-10.

## 23. likes

One like per user per post.

| Field | Type | Required | Constraint |
|---|---|---|---|
| postId | ObjectId (ref posts) | required | - |
| userId | ObjectId (ref users) | required | - |

Indexes: `{postId, userId} unique`.

Schema owner: P7. Writer: P7. Writing requirement: BLG-06.

## 24. favourites

One saved hotel or public itinerary per user.

| Field | Type | Required | Constraint |
|---|---|---|---|
| userId | ObjectId (ref users) | required | - |
| targetType | enum(hotel, itinerary) | required | - |
| targetId | ObjectId (ref hotels or itineraries) | required | - |

Indexes: `{userId, targetType, targetId} unique`.

Schema owner: P5. Writer: P5. Writing requirement: BON-02.

## 25. reports

User reports and their moderation resolution.

| Field | Type | Required | Constraint |
|---|---|---|---|
| reporterId | ObjectId (ref users) | required | - |
| targetType | enum(post, comment, review, itinerary) | required | - |
| targetId | ObjectId | required | - |
| reason | string | required | non-empty |
| status | enum(open, dismissed, hidden, deleted) | required | - |
| resolvedBy | ObjectId (ref users) | optional | absent until resolved |
| resolvedAt | Date (UTC) | optional | absent until resolved |
| createdAt | Date (UTC) | required | - |

Indexes: `{status, createdAt}, {reporterId, targetType, targetId} unique`.

Schema owner: P2. Writer: P2. Writing requirements: GEN-09, GEN-10.

## 26. notifications

In-app notification and its email delivery state.

| Field | Type | Required | Constraint |
|---|---|---|---|
| userId | ObjectId (ref users) | required | - |
| type | enum(booking_confirmed, booking_cancelled, refund_issued, schedule_changed, account_suspended, provider_deactivated) | required | exactly the six literals in `modules.md` 8 |
| payload | object | required | exactly `{reference?, bookingType?, bookingId?, status?, amountMinor?, effectiveDate?}` |
| readAt | Date (UTC) | optional | absent until read |
| emailStatus | enum(pending, sent, failed, skipped) | required | - |
| createdAt | Date (UTC) | required | - |

Indexes: `{userId, readAt, createdAt}`.

Schema owner: P1. Writers: P1, P2. Writing requirements: GEN-01, GEN-01-B, ACC-15, ACC-16, FLT-05, FLT-06, FLT-23, FLT-26, HTL-17, HTL-21, PAY-03.

## 27. audit_logs

Append-only admin action log.

| Field | Type | Required | Constraint |
|---|---|---|---|
| actorId | ObjectId (ref users) | required | - |
| action | enum(account_suspended, content_deleted, provider_deactivated, moderator_created, admin_password_reset, report_decided) | required | exactly the six literals in `modules.md` 8 |
| targetType | string | required | non-empty |
| targetId | ObjectId | required | - |
| metadata | object | required | flat JSON primitives; never a secret |
| createdAt | Date (UTC) | required | - |

Indexes: `{createdAt}`.

Schema owner: P1. Writers: P1, P2. Writing requirements: ACC-07a, ACC-13, ACC-15, ACC-16, GEN-10.

## 28. media

Stored upload metadata; the file itself is on disk and served by URL.

| Field | Type | Required | Constraint |
|---|---|---|---|
| ownerType | enum(post, activity, hotel, airline) | required | - |
| ownerId | ObjectId | required | - |
| url | string (URL) | required | - |
| mime | string | required | `image/jpeg` or `image/png` |
| sizeBytes | integer | required | <= 5 MB |
| createdAt | Date (UTC) | required | - |

Indexes: no index specified (OQ-1).

Schema owner: P2. Writers: P2, P3, P5. Writing requirements: GEN-08, BLG-10, ITN-12.

## Index plan

These are the 20 rows of the section 5 index table, verbatim.

| Collection | Index |
|---|---|
| users | {email} unique, {role, status} |
| sessions | {userId, revokedAt}, TTL {expiresAt} |
| flights | {airlineId, flightNumber, departureUtc}, {departureAirportId, arrivalAirportId, status, departureUtc}, {status, departureUtc} |
| seats | {flightId, cabinId, seatNo} unique, {bookingId} |
| flight_bookings | {reference} unique, {userId, status, createdAt}, {status, holdExpiresAt} |
| hotels | {cityId, isActive}, {countryCode, isActive} |
| rooms | {hotelId, roomNumber} unique, {hotelId, isActive} |
| room_nights | {roomId, date} unique, {hotelId, date, state}. No TTL, see 8.3 |
| hotel_bookings | {reference} unique, {userId, status, checkIn}, {status, holdExpiresAt}, {hotelId, checkIn} |
| reviews | {bookingId} unique, {hotelId, createdAt} |
| payments | {stripePaymentIntentId} unique, {bookingType, bookingId} |
| refunds | {bookingId}, {stripeRefundId} unique |
| posts | {status, score, createdAt}, {authorId}, {tags} |
| itineraries | {userId, updatedAt}, {visibility, startDate}, {days._id}, {days.activities._id}, {days.budgets._id}, {transportCosts._id} |
| notifications | {userId, readAt, createdAt} |
| reports | {status, createdAt}, {reporterId, targetType, targetId} unique |
| favourites | {userId, targetType, targetId} unique |
| likes | {postId, userId} unique |
| exchange_rates | {date, base} unique |
| audit_logs | {createdAt} |

Equality fields before range fields: flight search filters route and status by equality and departureUtc by range, so status precedes departureUtc. The earlier order had the range field first and would have made the status filter a scan inside the index.

`room_nights` carries no TTL index: a TTL deletes a held row at its expiry, slightly before the sweep marks the booking Expired, and a late webhook would then confirm a stay whose inventory has already been deleted. The sweep deletes expired held rows itself; see 8.3.

Eight collections have no listed index: `email_verifications`, `password_reset_tokens`, `airlines`, `airports`, `webhook_events`, `attractions`, `comments`, `media`. This file writes "no index specified" for each and lists them under **Open questions** rather than inventing an index.

## Transaction map

Every inventory mutation runs inside one MongoDB session with `withTransaction` through `TransactionRunner`. A guard that returns null or a zero modified count aborts the transaction, so nothing persists. Stripe calls are external side effects and never run inside the database transaction.

| Path | Reads | Writes | Where the guard aborts |
|---|---|---|---|
| Flight hold (8.1, 8.1b) | `flights` by `_id`, `status`, `departureUtc` and the cabin `$elemMatch` with `available >= n` | insert one `flight_bookings` in Pending Payment with `held=true`, `holdExpiresAt`, segments, `heldSeats`, `passengerCounts` and `totalMinor`; then `$inc` each segment's cabin `available -= n`, `held += n` | A null `findOneAndUpdate` is disambiguated by one follow-up read: not found or wrong status -> `FLIGHT_NOT_BOOKABLE`; departing within the minute -> `FLIGHT_DEPARTING`; otherwise -> `INSUFFICIENT_SEATS`. The transaction aborts, rolling back the booking insert and every earlier counter update. A round trip's second failure aborts the first. |
| Hotel hold (8.3) | target `room_nights` keys; lapsed held rows for those keys; room occupancy and room state | insert one `hotel_bookings` in Pending Payment; delete lapsed held `room_nights`; insert the new held rows with `bookingId` and `expiresAt` | A duplicate key on `{roomId, date}` becomes `ROOM_UNAVAILABLE` and aborts the transaction, so no partial hold and no orphan booking persist. |
| Flight confirm | `flight_bookings` by `_id` and status `pending_payment`; `heldSeats`; each cabin's `held` | booking status `confirmed`, `reference`, `paymentId`, `held=false`; `$inc` each cabin `held -= n` | `confirm` guards `held >= n` and asserts `modifiedCount` equals the number of lines; a zero or partial match throws and aborts the transaction. |
| Hotel confirm | `hotel_bookings` by `_id`; every `room_nights` row for that booking | every row `state=booked` and `expiresAt` unset; booking status `confirmed`, `reference`, `paymentId` | The updated row count must equal the number of nights the booking covers; a mismatch throws and aborts the transaction. |
| Expiry sweep (8.7) | bookings with status `pending_payment` and `holdExpiresAt <= now`; `heldSeats`; `room_nights` for hotel bookings | booking status `expired`, `held=false`; flight cabins `available += n`, `held -= n`; delete the booking's held `room_nights`; cancel the PaymentIntent before release (Stripe call outside the transaction) | The conditional update on `{_id, status: "pending_payment"}` returns zero modified rows if another path moved the booking; the sweep skips it. Bookings with `held=false` are skipped. |
| Flight cancel | `flight_bookings` by `_id` and status `confirmed`; segments; cancellation tiers | booking status `cancelled`, `cancellation {feeMinor, refundPercent, refundId, at}`; insert the refund row; `$inc` each cabin `available += n`; queue the notification | A conditional status update that matches zero rows returns `409` with the current status and aborts the transaction, so no refund row or inventory release persists. |
| Hotel cancel | `hotel_bookings` by `_id` and status `confirmed`; rooms; cancellation tiers | booking status `cancelled`, `cancellation {feeMinor, refundPercent, refundId, at}`; insert the refund row; delete the booking's `booked` `room_nights`; queue the notification | A conditional status update that matches zero rows returns `409` with the current status and aborts the transaction, so no refund row or room release persists. |
| Change reserve (8.5 step 1) | original `flight_bookings` in Confirmed; target `flights` and cabins | target cabins `available -= n`, `held += n`; booking `changePending.targets` and `changePending.expiresAt` | A null target guard is a typed failure and aborts the transaction; every target increment rolls back and the original booking is untouched. |
| Change settle (8.5 step 3) | booking with `changePending`; target and old segments | target cabins `held -= n`; old cabins `available += n`; swap the segment; append `changeHistory`; clear `changePending`; attach the payment or refund outcome | A conditional update that matches zero rows means the state moved; no partial settle persists. |
| Change expiry or failure (8.5 step 4) | booking `changePending` and targets | target cabins `available += n`, `held -= n`; clear `changePending`; the original booking stays untouched | A conditional update that matches zero rows is a no-op; the target hold is released exactly once. |
| Webhook transition (8.4) | `webhook_events` by `stripeEventId` (via the unique insert); booking by `_id` and current status; `heldSeats` or `room_nights` | insert the `webhook_events` row; conditional booking status update; flight or hotel confirm counters; refund row for a late payment; notification | A duplicate key on `stripeEventId` is `duplicate`: answer 200 and do nothing. Zero modified rows is `moved`: a late payment is refunded, recorded and notified, and Stripe still receives 200. The transaction aborts rather than committing a partial transition. |

Seat assignment (8.2) is **non-transactional**: it inserts or deletes a single `seats` row and relies on the unique `{flightId, cabinId, seatNo}` index; a duplicate key returns 409. It changes no cabin counter and holds no multi-document invariant, so a transaction would add no safety.

The availability read (8.3) is **non-transactional**: it is read-only, reads `room_nights` and `rooms`, and treats a row as occupying its room when `state=booked` or `state=held` with `expiresAt` still ahead. It writes nothing, so there is nothing to roll back; the 30-second sweep lag is handled by the read rule itself.

`POST /api/flight-bookings` completion is not transactional with the hold (8.1b). It is a second request against a booking that already exists; it attaches passengers, validates them against `passengerCounts`, fixes `totalMinor`, and keeps `held=true` until confirmation or expiry.

## Money and dates

- Every amount is an integer in minor units. The exponent is per currency: most supported codes use 2 decimals, JPY uses 0. One table keyed by the supported currency list converts between minor units and display amounts; a fixed `x100` is wrong.
- Bookings are priced in the platform currency and store no currency field (PAY-04). `payments` and `refunds` store the currency they were charged and refunded in (PAY-01). Itinerary activities, budgets, linked bookings and transport costs each carry their own `currency` for ITN-14 and ITN-18; booking prices are never converted.
- Every stored instant is UTC, ISO-8601 with `Z`. A response that shows a time also returns its IANA zone as `timeZone`. Hotel `checkIn`/`checkOut` and `room_nights.date` are `YYYY-MM-DD`; itinerary days are calendar dates with no zone.
- Seeded dates are relative to the seed run, never fixed. The demo depends on a past Completed stay, two flights on the same route and cabin, and a full cabin for the negative tests.

## Ownership

| Collection | Schema owner | Writer lanes | Writing requirement IDs |
|---|---|---|---|
| users | P1 | P1, P2 | ACC-01, ACC-02, ACC-04, ACC-05, ACC-07, ACC-07a, ACC-08, ACC-09, ACC-12, ACC-13, ACC-15, ACC-16 |
| sessions | P1 | P1, P2 | ACC-04, ACC-05, ACC-06, ACC-07, ACC-07a, ACC-08, ACC-12, ACC-15, ACC-16, ACC-19 |
| email_verifications | P1 | P1 | ACC-01, ACC-02 |
| password_reset_tokens | P1 | P1 | ACC-07 |
| airlines | P3 | P3, P2 | FLT-01, FLT-04, FLT-08, FLT-09, ACC-15, GEN-08 |
| airports | P3 | P3, P1 (seed) | FLT-02 |
| flights | P3 | P3, P4 | FLT-03, FLT-04, FLT-05, FLT-06, FLT-12, FLT-22, FLT-23, FLT-26, FLT-27, FLT-30 |
| seats | P3 | P3 | FLT-28 |
| flight_bookings | P4 | P4, P3, P7 | FLT-06, FLT-12, FLT-19, FLT-22, FLT-23, FLT-26, FLT-27, PAY-01, PAY-02, PAY-03, GEN-11 |
| hotels | P5 | P5, P2, P6 | HTL-01, HTL-09, HTL-10, HTL-23, ACC-15, GEN-08 |
| rooms | P5 | P5, P6 | HTL-03, HTL-04, HTL-05, HTL-06, HTL-18 |
| room_nights | P6 | P6 | HTL-16, HTL-17, HTL-18, HTL-21, PAY-01 |
| hotel_bookings | P6 | P6, P7 | HTL-16, HTL-17, HTL-18, HTL-21, HTL-23, PAY-01, PAY-02, PAY-03, GEN-11 |
| reviews | P6 | P6, P2 | HTL-23, HTL-26, GEN-10 |
| payments | P7 | P7 | PAY-01, FLT-27 |
| refunds | P7 | P7 | PAY-01, PAY-03, FLT-27 |
| webhook_events | P7 | P7 | PAY-01, FLT-27 |
| exchange_rates | P1 | P1 | ITN-18 |
| attractions | P1 | P1 (seed) | none (section 5.1 seed data) |
| itineraries | P8 | P8, P2 | ITN-01, ITN-05, ITN-07, ITN-08, ITN-10, ITN-12, ITN-14, ITN-16, ITN-20, ITN-21, ITN-27, GEN-10 |
| posts | P7 | P7, P2 | BLG-01, BLG-04, BLG-05, BLG-06, BLG-08, BLG-09, BLG-10, BLG-13, GEN-10 |
| comments | P7 | P7, P2 | BLG-05, BLG-07, GEN-10 |
| likes | P7 | P7 | BLG-06 |
| favourites | P5 | P5 | BON-02 |
| reports | P2 | P2 | GEN-09, GEN-10 |
| notifications | P1 | P1, P2 | GEN-01, GEN-01-B, ACC-15, ACC-16, FLT-05, FLT-06, FLT-23, FLT-26, HTL-17, HTL-21, PAY-03 |
| audit_logs | P1 | P1, P2 | ACC-07a, ACC-13, ACC-15, ACC-16, GEN-10 |
| media | P2 | P2, P3, P5 | GEN-08, BLG-10, ITN-12 |

## Open questions

- **OQ-1. Eight collections have no index row.** `email_verifications`, `password_reset_tokens`, `airlines`, `airports`, `webhook_events`, `attractions`, `comments` and `media` have no index in the section 5 table. The table is recorded as written and no index is added here. If the team wants the obvious candidates, they would be: `email_verifications {tokenHash} unique` and TTL `{expiresAt}`; `password_reset_tokens {tokenHash} unique` and TTL `{expiresAt}`; `airlines {code} unique`; `webhook_events {stripeEventId} unique`; `comments {postId, createdAt}`; `media {ownerType, ownerId}`; `airports` and `attractions` need only their `_id` primary key. These are proposals, not part of the index plan. The field-level unique constraints in the field tables are authoritative for validation.
- **OQ-2. Airline baggage defaults versus cabin baggage.** `PLAN.md` section 5 puts `freeBags` and `maxBagKg` on both `airlines.baggagePolicy` and `flights.cabins`, while FLT-08 and P3 section 7 say the cabin's free allowance governs weight and the airline's `maxExtraBags` and price govern extras. The project lead confirmed on 17/11 that the airline values are defaults copied into a cabin at creation and the cabin is authoritative afterwards; an airline edit affects only cabins created later. The field tables follow that decision.
- **OQ-3. Booking reference uniqueness.** The section 5 index row says `{reference} unique`, but `PLAN.md` section 6 and 8.1b say the reference is issued at confirmation, after holds create bookings. The project lead confirmed on 17/11: `reference` is absent on holds, never null, and the unique index is implemented as `{reference:1}, {unique:true, partialFilterExpression:{reference:{$type:"string"}}}`. Expired and Pending bookings return no reference. The index plan keeps the verbatim row and this note records the implementation.
- **OQ-4. Optional session fields.** `PLAN.md` section 5 names `ip` and `userAgent` but does not mark them required. I propose storing them when the request supplies them and leaving them optional; they are not part of any invariant.
- **OQ-5. Policy snapshot shape.** The project lead confirmed on 17/11: flight `policySnapshot` is `{policyVersion:int, cancellationTiers:[{daysBefore:int, refundPercent:int}]}` from the outbound airline (FLT-12), because baggage terms live on each segment; hotel `policySnapshot` is `{policyVersion:int, cancellationTiers:[{daysBefore:int, refundPercent:int}], checkInTime:"HH:mm", checkOutTime:"HH:mm"}`. `policyVersion` starts at 1 and increments on every policy write.
- **OQ-6. Negative fare difference while a change is pending.** `changePending` names only `paymentId`, and the project lead confirmed it is set only for a positive delta. A negative delta creates a refund, but the plan does not name a field for that refund id while the change is pending. I propose looking the refund up by `bookingId` and `purpose`/reason, or adding a `refundId` to `changePending` in a follow-up; the field table does not add one.
- **OQ-7. Star class range.** `PLAN.md` section 5 names `starClass` but does not give a range. I propose an integer 1-5, the conventional hotel star scale; the field is marked required but the range needs confirmation.
- **OQ-8. Hotel times before HTL-09.** `checkInTime` and `checkOutTime` are listed on the hotel, but HTL-09 is the route that sets them. I propose the hotel create/update path requires both, so the document always has them; the alternative is to allow them to be absent until the first policy write. The field table marks them required.
- **OQ-9. Room date-range bounds.** `rooms.availability` and `rooms.blocked` use `{from, to}` but `PLAN.md` does not say whether `to` is inclusive. I propose `YYYY-MM-DD` with `from` inclusive and `to` exclusive, matching the night-expansion rule for a stay; the non-overlap check must use the same convention.
- **OQ-10. `everReserved` trigger.** `PLAN.md` says deletion is allowed only for a room that has never been reserved. I propose setting `everReserved=true` on the first successful hold, not on confirmation, because a hold is a reservation attempt that already consumes inventory; the alternative is to set it at confirmation and allow deletion after a lapsed hold.
- **OQ-11. Optional profile fields.** `PLAN.md` does not mark `phone`, `description`, `photos` or `amenities` required. I propose keeping them optional and letting the feature DTOs decide which are required at creation; none participates in an invariant.
- **OQ-12. Transport mode cap.** The project lead confirmed on 17/11 that `transportCosts.mode` is a free string, trimmed, 1-50 characters. This is a team choice, not a workbook requirement.

## Deviations

The two structural deviations from a collection-per-concept model are already decided elsewhere and are not restated here: tags are a bounded `string[]` on the post (ADR-0002), and a moderator is bound by `providerType` + `providerId` on the user rather than a separate collection (ADR-0003). `docs/api-conventions.md` remains the contract companion; where it differs from `PLAN.md` section 7, section 7 wins.

Two field shapes were approved by the project lead on 17/11 where `PLAN.md` section 5 is silent: the expanded per-segment baggage snapshot and `flight_bookings.passengerCounts` at hold. Both are marked `(lead decision)` in the field tables. They add no endpoint and do not change the section 7 contract.
