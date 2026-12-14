# Requirements Audit — 2026-12-11

**Scope:** whole repository (`develop` @ `d273e15`) audited against
`docs/requirements/Project Description Markdown/Project_Description.md` and
`docs/requirements/Requirements.xlsx` (104 mandatory and 11 bonus requirements).

**Method:** seven read-only module audits (ACC, FLT, HTL, PAY and lifecycle, ITN,
BLG and moderation, GEN, bonus and structure) traced each requirement from
controller to service to schema, and then into the Next.js page or component.
Every gap listed below was re-checked by hand against the cited code. In addition,
all §8 endpoints were compared mechanically with `docs/api/openapi.json`, and the
build and test suites were run.

---

## 1. Summary

| Area | Result |
|---|---|
| Mandatory requirements | **94 Met · 10 Partial · 0 Missing** (of 104) |
| Bonus requirements | **11 / 11 Met** |
| §8 endpoint coverage | **119 / 119** required method+path pairs present in OpenAPI |
| §9 rendering strategy | Matches the recommended table (see §5) |
| Backend lint / build / unit | ✅ pass: 0 lint errors, build OK, **333 / 333** unit tests |
| Backend E2E (35 suites, 468 tests) | ✅ pass: **468 / 468**. The binary download for `mongodb-memory-server` had to be fetched once outside Jest first; see the note below §1. |
| Frontend typecheck / lint / unit / build | ✅ pass: typecheck OK, 0 lint errors (44 warnings, all in `components/icons/*`), **424 / 424** Vitest tests, `next build` OK |

**E2E setup note:** on a first run, `mongodb-memory-server` downloads a ~280 MB MongoDB binary inside each suite's startup hook. A slow connection lets the Jest timeout cut the download off, which leaves a truncated zip and causes `MD5 check failed` in every suite. To fix it, delete `~/.cache/mongodb-binaries/*.zip*` and pre-fetch the binary once with no timeout:
`node -e "require('mongodb-memory-server-core').MongoBinary.getPath().then(console.log)"` (run in `backend/`).

The two highest-risk items are not in the code:

1. **`main` has not been released since M1.** `origin/develop` is **146 commits ahead** of `origin/main` (last merge 2026-11-21). §10.2/§10.4 require a `develop → main` release at each milestone, and the M2 deadline is **today (11/12)**.
2. **Admins cannot create an airline or a hotel from the UI** (FLT-01 and HTL-01). Because of this, ACC-13 (create a moderator for a provider) only works for providers that were seeded.

---

## Fix status (updated 2026-12-11, end of day)

Sections 1 to 6 below are the audit as found at `d273e15`; this table records
what has changed since. "Merged" means on `origin/develop`; "In PR" means
pushed and awaiting review.

**Mandatory-requirement gaps (§2):**

| Gap | Status | Where |
|---|---|---|
| #1 FLT-01 / HTL-01 admin create airline and hotel | ✅ Fixed. The create dialogs are mounted in `providers-table.tsx`. | Merged, PR #283 |
| #2 PAY-03 hotel refund status | ✅ Fixed. The frontend `RefundStatus` uses `'refunded'`. | Merged, PR #283 |
| #3 ITN-16 transport-cost edit | ✅ Fixed. Edit mode in `editor-transport-panel.tsx`. | Merged, PR #283 |
| #4 ITN-12 remove saved activity images | ✅ Fixed. The delete route accepts the media id or the URL filename; every image has a remove button. | Merged, PR #283 |
| #5 GEN-07 hide and reactivation audit | ✅ Fixed. `content_hidden`, `account_reactivated` and `provider_reactivated` audit rows. | Merged, PR #283 |
| #6a GEN-10 author reaching a hidden post | ✅ Fixed. "My blog" flags hidden posts and opens them in the editor. | Merged, PR #283 |
| #6b GEN-10 admin reading a hidden itinerary | ✅ Fixed. Read-only `/admin/reports/itinerary/[id]`, linked from Reports. | Merged, PR #285 |
| #6c GEN-10 60 s ISR cache after hide or delete | ✅ Fixed. Admin hide and delete revalidate `/blog/[id]`, `/authors/[id]` and `/itineraries/public/[id]`. | Merged, PR #285 |
| #7 GEN-06 schedule change in UTC | ✅ Fixed. `effectiveDate` carries the departure airport's wall clock with its offset; inbox and email show it unconverted. | Merged, PR #286 |
| #8 ITN-20 private itinerary still cached | ✅ Fixed. Making an itinerary private or deleting it revalidates its public page. | Merged, PR #285 |
| #9 GEN-02 toast-only validation in itinerary editors | ✅ Fixed. Messages appear under their fields, with `aria-invalid` and `aria-describedby`. | Merged, PR #286 |
| #10 ACC-11 admin reading any private itinerary | ✅ Fixed. Admins read another user's itinerary (detail and PDF) only once it is reported or hidden, and never see its linked bookings. | Merged, PR #285 |

**Correctness and robustness defects (§3):**

| Defect | Status | Where |
|---|---|---|
| Failed Stripe refund is terminal | ✅ Fixed. A leased job retries refunds Stripe never received (5 min, 30 min, 2 h, 6 h) with the same idempotency key. | Merged, PR #284 |
| Flight sweep ignores a failed `cancelIntent`; succeeded intent marked failed | ✅ Fixed. The sweep retries for 15 minutes before releasing seats; a payment Stripe would not cancel because it succeeded is no longer marked failed. | Merged, PR #284 |
| Payment after `holdExpiresAt` but before the sweep still confirms | ⏸ Unchanged. It confirms only if every night or seat is still free; judged acceptable. | — |
| Deactivation not transactional | ✅ Fixed. One transaction; the user's cached public pages are refreshed. | In PR, `fix/backend-consistency` |
| Duplicate flight number race | ✅ Fixed. Unique index on airline, flight number and local departure date (`departureLocalDate`). | In PR, `fix/backend-consistency` |
| Fire-and-forget flight notifications | ✅ Fixed. `NotificationWriter.tryNotify` logs every failure. | In PR, `fix/backend-consistency` |
| Frontend hard-codes `'USD'` | ⏸ Kept by decision. USD is the platform currency by design (PAY-04). | — |
| Dead or divergent code | ✅ Fixed. `confirmAfterPayment`/`confirmInSession`, `issueReference` and `assertUniqueCabinClasses` removed; hotel tests now confirm through the verified-payment path (§6.4). | In PR, `fix/backend-consistency` |
| `Secure` cookie flag depends on `NODE_ENV` | ℹ️ Still to check in `render.yaml`. | — |

**Process and housekeeping (§5):**

| Item | Status |
|---|---|
| §10.2 `develop → main` release | ❌ Still open. `origin/main` is at 2026-11-21 and `develop` is 154 commits ahead. The team is handling the release. |
| README Node version | ✅ Fixed. `README.md` says Node 26 LTS, matching `.nvmrc`, both `engines` and CI. |
| `AI_PROMPTS.txt` `Tool:` field | ⏸ Not changed. |
| 44 frontend lint warnings (icons) | ⏸ Not changed. They are warnings, not errors. |

All 10 mandatory-requirement gaps are closed on `develop`, so the 10 requirements
marked 🟡 Partial in §4 (FLT-01, HTL-01, PAY-03, ITN-12, ITN-16, ITN-20, GEN-02,
GEN-06, GEN-07, GEN-10) are now Met, and footnotes ¹ and ² there (ACC-11, ACC-13)
no longer apply: **104 / 104 Met**. The "In PR" rows are robustness fixes with no
requirement attached.

## 2. Gaps in mandatory requirements (all verified)

Severity: **High** means a demo-visible break of an acceptance criterion. **Medium** means the criterion is partly unmet. **Low** means an edge case or a wording deviation.

| # | Req | Sev | Gap | Evidence |
|---|---|---|---|---|
| 1 | FLT-01, HTL-01 (→ ACC-13) | **High** | The admin "Add airline" and "Add hotel" buttons are disabled `TODO` placeholders. `CreateAirlineDialog` and `CreateHotelDialog` are implemented but never mounted, so an admin cannot create a provider in the UI. The backend `POST /api/airlines` and `POST /api/hotels` routes work. | `frontend/src/features/admin/providers-table.tsx:174-183`; `features/airline-moderator/create-airline-dialog.tsx:75`; `features/hotel-moderator/create-hotel-dialog.tsx` |
| 2 | PAY-03 | **High** | The hotel refund status is blank once a refund succeeds. The backend emits `'refunded'`, but the frontend type and label map only know `'succeeded'`, so `REFUND_STATUS_LABELS['refunded']` is `undefined`. | `frontend/src/features/hotel-bookings/hotel-booking-model.ts:24,123-127` vs `backend/src/database/schemas/payment.schema.ts:17`; rendered at `hotel-booking-detail.tsx:338` |
| 3 | ITN-16 | Medium | There is no UI to **edit** a transport cost: `updateTransportCost` is defined but never called, and the panel only adds or deletes. | `frontend/src/features/itineraries/api.ts:207`; `components/editor-transport-panel.tsx:60-108` |
| 4 | ITN-12 | Medium | Activity images that already exist cannot be removed. The read model exposes URLs only (no media id), and the remove button appears only for images uploaded in the current session. | `components/editor-day-card.tsx:344-377`; `features/itineraries/types.ts:39` |
| 5 | GEN-07 (§6.6 "auditable") | Medium | A direct admin **hide** writes no audit row, and the audit vocabulary has no hide or reactivate action. Account and provider **reactivation** are also unaudited. | `backend/src/modules/reports/reports.service.ts:212-217`; `database/schemas/audit-log.schema.ts:4-11`; `modules/admin/admin.service.ts:289-292` |
| 6 | GEN-10 | Medium | (a) An author cannot open their own *hidden published* post: `/blog/[id]` fetches without cookies and returns `notFound()`, although the backend allows the author. (b) Admins have no UI path to view a hidden itinerary. (c) Admin hide or delete does not purge the 60 s ISR cache of `/blog/[id]`. | `frontend/src/app/blog/[id]/page.tsx:13,20,33`; `features/blog/personal-posts.tsx:42`; `features/itineraries/server-data.ts:60-82` |
| 7 | GEN-06 | Low | The `schedule_changed` notification prints a raw UTC ISO string instead of the airport's local time. | `backend/src/modules/flights/flights.service.ts:657-662`; `frontend/src/features/notifications/notifications-inbox.tsx:46` |
| 8 | ITN-20 | Low | "Setting Private removes them immediately" does not hold for `/itineraries/public/[id]`, which can still be served from the 60 s ISR cache, and itineraries have no `revalidatePath` (only blog does). Search results do update immediately. | `frontend/src/app/itineraries/public/[id]/page.tsx:29`; `revalidatePath` only in `features/blog/post-revalidation.ts` |
| 9 | GEN-02 | Low | The inline itinerary editors (budget row, transport panel, day card, flight and hotel finders) report validation errors as toasts, not next to the field. | `components/editor-budget-row.tsx:59-62`, `editor-transport-panel.tsx:62-71`, `editor-day-card.tsx:170-176` |
| 10 | ACC-11 | Low | An admin can read **any private itinerary** through `GET /api/itineraries/:id` and the PDF export. ACC-11 grants admins *bookings* only, and §6.5 says private itineraries are owner-only. | `backend/src/itineraries/itineraries.service.ts:196` |

## 3. Correctness and robustness defects (no direct requirement failure)

| Sev | Defect | Evidence |
|---|---|---|
| Medium | A **failed Stripe refund is terminal**: `issueRecorded` returns for any status other than `pending`, and `refundLatePayment` ignores status. The booking stays Cancelled, the customer is not refunded, and there is no retry or reconcile path. | `backend/src/modules/payments/refunds.service.ts:79-83,382-383` |
| Medium | The flight hold sweep swallows a failed Stripe `cancelIntent` and expires the booking anyway, unlike the hotel sweep, which stops on failure. `cancelIntentForBooking` marks the payment `failed` even when Stripe refused to cancel because the intent had already succeeded. Recovery depends on the late webhook auto-refund. | `backend/src/modules/flights/flight-bookings.service.ts:1025-1031`; `modules/payments/payments.service.ts:319-324` |
| Low | A payment that succeeds after `holdExpiresAt` but before the 30 s sweep still **confirms**, provided the inventory is free. HTL-18 and FLT-22 say "on timeout → Expired". `Expired → Confirmed` itself is correctly blocked. | `modules/payments/adapters/local-bookings.adapter.ts:93-129`; `hotel-bookings/inventory/room-inventory.service.ts:152-171` |
| Low | Account deactivation is three separate writes (status, then sessions, then hiding content) with no transaction. A partial failure leaves a deactivated user whose posts and itineraries are still public. | `backend/src/modules/users/users.service.ts:95-103` |
| Low | The duplicate-flight-number check is check-then-insert on a non-unique index, so two concurrent creates can both succeed. | `modules/flights/flights.service.ts:107-113`; `database/schemas/flight-catalog.schema.ts:151` |
| Low | Notifications on flight paths are fire-and-forget (`.catch(() => undefined)`), so a transient DB error silently drops FLT-05/06 notifications. | `modules/flights/flights.service.ts:551-577,655-663` |
| Low | The frontend hard-codes `'USD'` while the backend uses `PLATFORM_CURRENCY`. This is harmless while `.env.example` keeps `USD`. | `features/payments/booking-summary.tsx:113`, `payment-status.tsx:140`, `notifications-inbox.tsx:43` |
| Low | Dead or divergent code: `HotelBookingService.confirmAfterPayment/confirmInSession`, `FlightBookingsService.issueReference`, and `assertUniqueCabinClasses` are never called. | `hotel-bookings/booking/hotel-booking.service.ts:190-236`; `flight-bookings.service.ts:1176-1206`; `flight-validation.ts:39-56` |
| Info | The `Secure` cookie flag depends on `NODE_ENV === 'production'`. `render.yaml` sets `NODE_ENV`, so check that its value is `production`. | `backend/src/modules/auth/cookies.ts:25`; `render.yaml:13` |

**Verified sound** (checked directly):
- **Seat holds** use a guarded `$elemMatch` with `$inc`, so seats cannot be oversold.
- **Room holds** use per-night rows with a unique `{roomId,date}` index, so the whole request is all-or-nothing.
- **The Stripe webhook** checks an HMAC over the raw body with a 300 s tolerance and `timingSafeEqual`, and is idempotent by `stripeEventId`.
- **Amounts** are taken from the server and cross-checked on the webhook.
- **Login** has a 5-attempt / 15-minute lockout, a 30-minute server-side idle timeout, revoke-on-logout, httpOnly cookies, and no tokens in Web Storage.
- **Pagination** is fixed at 10 with the client `limit` stripped.
- **Uploads** are validated by JPEG/PNG magic bytes with a 5 MB limit and per-owner caps.
- **FX** refreshes on a daily cron with a cached fallback, and the key stays server-side.
- **Blog** search ranks by score then newest; likes are unique per user and post; there are no XSS sinks; drafts and hidden posts do not leak.

## 4. Requirement status matrix

**Accounts & Admin:**

| ACC-01 | 04 | 05 | 06 | 07a | 08 | 09 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅¹ | ✅ | ✅² | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

¹ admin over-permission on private itineraries (gap #10). ² limited by gap #1.

**Flights:**

| FLT-01 | 02 | 03 | 04 | 05 | 06 | 08 | 09 | 11 | 12 | 15 | 17 | 19 | 21 | 22 | 23 | 25 | 26 | 29 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

**Hotels:**

| HTL-01 | 02 | 03 | 04 | 05 | 06 | 08 | 09 | 10 | 11 | 12 | 15 | 16 | 17 | 18 | 20 | 21 | 22 | 23 | 24 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

**Payments:**

| PAY-01 | 02 | 03 | 04 |
|---|---|---|---|
| ✅ | ✅ | 🟡 | ✅ |

**Itineraries:**

| ITN-01 | 03 | 05 | 07 | 08 | 09 | 10 | 12 | 14 | 16 | 18 | 20 | 21 | 25 | 26 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 | ✅ | 🟡 | ✅ | 🟡 | ✅ | ✅ | ✅ |

**Blog:**

| BLG-01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

**Cross-cutting:**

| GEN-01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ✅ | 🟡 | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ | ✅ | 🟡 | ✅ | ✅ | ✅ | ✅³ | ✅³ | ✅³ | ✅³ |

³ The UX requirements (GEN-14 to GEN-17) were checked statically only: shell and navigation, breadcrumbs, `loading.tsx` and `error.tsx` coverage, shared design system. They were not judged visually.

**Bonus (all ✅):** ACC-02 (gate off by default: `EMAIL_VERIFICATION_REQUIRED=false`), ACC-07, GEN-01-B, FLT-27, FLT-28, HTL-26, ITN-27, ITN-28, BLG-13, BON-01, BON-02.

## 5. Course-process and structure checks

| Check | Status | Evidence / action |
|---|---|---|
| §10.2 milestone release `develop → main` | ❌ | `origin/main` last updated 2026-11-21; develop is 146 commits ahead. Release today. |
| §9 rendering strategy | ✅ | ISR (`revalidate=60` and `generateStaticParams`) on `/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`. Dynamic SSR on search, bookings and dashboards. Client components for likes and comments. `next build` confirms `●` (SSG/ISR) and `ƒ` (dynamic) markers. |
| §1.1 feature modules | 🟡 | `itineraries/` and `hotel-bookings/` live outside `backend/src/modules/`. This is cosmetic, but be ready to justify it. |
| §8.11 env handling | ✅ | `.env.example` documents `MONGODB_URI` and the other variables; `.env*` is git-ignored; no real secrets in tracked files. |
| §13.1 Swagger | ✅ | `/api/docs`, cookie auth scheme (`backend/src/app.setup.ts:103-127`). |
| README accuracy | 🟡 → ✅ | `README.md:33` said Node **24** LTS, but `engines` in both packages and `.nvmrc` say **26**. Fixed; see Fix status. |
| §11.1 AI prompt log | 🟡 | `AI_PROMPTS.txt` has 85 entries but **no `Tool:` field**, which the recommended format includes. |
| Branch and commit conventions | ✅ | 84 merge commits via PRs, 12 contributors, Conventional Commit style. |

## 6. Recommended fix order

1. Release `develop → main` for M2.
2. Mount `CreateAirlineDialog` and `CreateHotelDialog` in `providers-table.tsx` (gap #1).
3. Align the hotel `RefundStatus` with the backend (`'refunded'`) (gap #2).
4. Add a transport-cost edit control and removal of persisted activity images; expose media ids in the itinerary read model (gaps #3 and #4).
5. Audit `hideContent` and the reactivations (gap #5); let authors view their own hidden posts (gap #6a).
6. Add a retry path for failed refunds, and make the flight sweep abort when `cancelIntent` fails, matching the hotel sweep.
7. Fix the README Node version and add `Tool:` to the AI log template.
8. Lower priority: gaps #7 to #10 and the remaining Low items in §3.
