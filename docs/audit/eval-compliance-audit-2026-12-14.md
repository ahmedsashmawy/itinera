# Evaluation & Requirements Compliance Audit — 2026-12-14

**Scope:** Full compliance audit against [Requirements.xlsx](file:///d:/Dev/Software%20Project%201/Project/docs/requirements/Requirements.xlsx) and [Evaluation Seeding Data.xlsx](file:///d:/Dev/Software%20Project%201/Project/docs/requirements/Evaluation%20Seeding%20Data.xlsx) (`Preparation Guide` + `Seed List`), executed via 6 parallel read-only OpenChamber sessions (`opencode/hy4-flash-free`, folder `Eval & Requirements Audit 2026-12-14`) on branch `feature/M2-UI-01-itinera-foundation`.

---

## 1. Direct Answer: "Is this needed?"

**Yes — the Evaluation Seeding & `EGP` items are evaluation-blocking; the dead-code/comment cleanups are optional hygiene.**

| Bucket | Verdict | Why |
|---|---|---|
| **A. `EGP` Platform Currency Wiring** | **REQUIRED (P0)** | `Evaluation Seeding Data.xlsx` mandates `PLATFORM_CURRENCY=EGP`. The backend supports `EGP`, **but** the frontend hardcodes `'USD'` at `money.ts:2` (~80 components) and in direct literals, omits `currency` from notification/admin-booking DTOs, and caps the hotel price slider at `1000` (below 1,500–2,000 EGP rooms). Stripe would charge `EGP` while the entire UI displays `$`/`USD`. |
| **B. Evaluation Seeding & Reset Scripts** | **REQUIRED (P0)** | Current `npm run seed` only seeds a demo dataset relative to `Date.now()` (`Kyoto in five days`, `EgyptAir`, `Nile View Hotel`, fake `pi_seed_*` IDs, 8-row CSVs missing `LXR`/`luxor`). There is **no `--date D` seed script, no reset script, no real Stripe test PaymentIntents (`STR`), and none of the Seed List personas/bookings/posts/reports/notifications/FX cache rows**. |
| **C. Functional & Rendering Fixes (P1/P2)** | **REQUIRED (P1)** | Global ISR break (`layout.tsx:79`), page-2+ comment delete failure (`public-deletion-actions.ts:27-32`), `grandTotalMinor` currency mixing (`recalculate.ts:226`), FX base mismatch risk (`fx.service.ts:185`), clone dropping activity images (`itineraries.service.ts:878`), plus uncommitted M2 work & `AI_PROMPTS.txt` / `develop → main` (`§10`, `§13.2`). |
| **D. Dead Code, Comments, Duplicate Helpers** | **OPTIONAL** | Deleting the 9 unused files, consolidating 6 media URL normalizers, fixing the 1 lint warning (`theme-toggle.tsx:74`), and updating stale schema comments improve maintainability but do not block evaluation scenarios. |

---

## 2. `Evaluation Seeding Data.xlsx` Readiness Matrix

| Group / IDs | Seeded Today? | Schema & API Ready? | `EGP` Compatible? | Key Gaps (`path:line`) |
|---|---|---|---|---|
| **Preparation Guide (`D` seed + reset)** | **No** | Partial | — | `backend/src/seed/seed.ts:41-45` only handles `--reset-admin`; dates use `Date.now()` (`seed.service.ts:196`). No `seed:eval --date D` or `reset` script (nor re-apply for 15-min lock, 10-min holds, 30-min session `S1`). |
| **`REF` (Official datasets)** | **Partial** | **Yes** | **Partial** | `backend/seed/data/*.csv` have only **8 rows each**; `Airports.csv` and `Cities.csv` lack `LXR` / `luxor` (needed by `F1`, `F2`, `H4`, `I1`). |
| **`CFG` (EGP + Stripe + FX)** | **Partial** | **Yes** (backend) | **No** (frontend/env) | `.env.example:19` & `render.yaml:16` set `USD`; `frontend/src/lib/format/money.ts:2` hardcodes `'USD'`. |
| **Accounts (`A1`, `U1–U7`, `M1–M5`, `ACC-LIST`, `S1`)** | **Partial** (`A1` only) | **Yes** | **Yes** | Only admin + 1 demo hotel moderator (`mustChangePassword: false` at `seed.service.ts:318`) + 1 demo guest exist. None of `U1–U7`, `M1–M5`, `>=11` accounts, or `S1` are seeded. |
| **Flights (`AL1–AL4`, `F1–F11`, `HOLD-F5`, `FB1–FB7`)** | **No** (demo only) | **Yes** | **Partial** | Only 1 demo airline (`EgyptAir`) with wrong tiers/bag price and 7 demo flights on 4 corridors; **zero** flight bookings seeded. |
| **Hotels (`H1–H4`, `R1–R8`, `HB1–HB6`, `RV1`)** | **No** (demo only) | **Yes** | **Partial** | Only 1 demo hotel (`Nile View Hotel`, 4 rooms, 1 review, 2 demo bookings). `HB1` must be completed *without* review, not already reviewed. |
| **`STR` (Real Stripe test transactions)** | **No** | **Yes** | **Partial** | `hotel-bookings.seed.ts:152` writes fake `stripePaymentIntentId: 'pi_seed_...'` instead of real Stripe test PaymentIntents + at least 1 real refund. |
| **Itineraries & FX (`I1–I7`, `I3c`, `FX1`, `FXF`)** | **No** (demo only) | **Yes** | **At risk** | Only `"Kyoto in five days"` seeded (`itineraries.seed.ts:13`). `exchange_rates` is empty until runtime (`FX1` missing); no dedicated `FXF` failure flag. |
| **Blog, Reports, Audit, Notifications (`P1–P15`, `C1`, `L1`, `REP1–4`, `MOD1`, `LOG1`, `NOT1`, `IMG`)** | **No** | **Yes** | **No** (`NOT1`) | Zero posts/comments/likes/reports/audit logs/notifications seeded. `notification.schema.ts:18-25` has no `currency` key, so `NOT1` renders as `USD`. |

---

## 3. Confirmed `EGP` & `Requirements.xlsx` Compliance Gaps

### P0 — Evaluation-Blocking `EGP` Breakages
1. **Frontend `PLATFORM_CURRENCY` hardcoded to `'USD'` (`PAY-04`, `CFG`):**
   - `frontend/src/lib/format/money.ts:2`: `export const PLATFORM_CURRENCY = 'USD';` (imported across ~80 components).
   - **Fix:** Expose backend `PLATFORM_CURRENCY` (e.g. via `GET /api/reference/config` or `GET /api/config` / `NEXT_PUBLIC_PLATFORM_CURRENCY`) and remove the hardcoded `'USD'` default.
2. **Direct `'USD'` literals in checkout, refunds, notifications, flights, itineraries, profile:**
   - `frontend/src/features/payments/booking-summary.tsx:53,81,109,112,124-127,180` (`'Total (USD)'`, `currency="USD"`)
   - `frontend/src/features/payments/payment-status.tsx:140` (`formatMoney(amount, 'USD')`)
   - `frontend/src/features/notifications/notifications-inbox.tsx:47` & `notification-bell.tsx:54,70`
   - `frontend/src/features/hotel-search/hotel-search-form.tsx:644,665,687,708` (`Min per night (USD)`, `$` prefix)
   - `frontend/src/features/flights/flight-detail.tsx:295,428` & `flight-booking-detail.tsx:491`
   - `frontend/src/features/auth/profile-panel.tsx:315` (`USD`)
   - `frontend/src/features/itineraries/components/budget-breakdown-panel.tsx:105` & `linked-bookings-panel.tsx:197,312`
   - **Fix:** Pass `booking.currency` / `refund.currency` / runtime `platformCurrency` and interpolate labels.
3. **Notification & Admin Booking payloads omit `currency` (`GEN-01`, `ACC-17`, `PAY-03`):**
   - `backend/src/database/schemas/notification.schema.ts:18-25` (`NOTIFICATION_PAYLOAD_KEYS` has `amountMinor` without `currency`; `refunds.service.ts:429-435` omits `currency`).
   - `backend/src/modules/admin/dto/admin.dto.ts:166-176` (`AdminBookingView` has `totalMinor` without `currency`; `bookings-table.tsx:74` falls back to `PLATFORM_CURRENCY`).
   - **Fix:** Add `currency` to both payloads/DTOs populated from backend `PLATFORM_CURRENCY`.
4. **Hotel price slider max too low for EGP (`HTL-12`):**
   - `frontend/src/features/hotel-search/hotel-search-form.tsx:63`: `const PRICE_SLIDER_MAX = 1000;` (seeded EGP rooms are 800–2,000 EGP).
   - **Fix:** Scale slider default max (e.g. `5000` for EGP or dynamic max from results).
5. **FX cache base mismatch risk under `PLATFORM_CURRENCY=EGP` (`ITN-18`, `FX1`):**
   - `backend/src/modules/fx/fx.service.ts:141-142` filters `{ base }` using `PLATFORM_CURRENCY` (`EGP`), while `:185` saves `base: (body.base ?? base).toUpperCase()`. If FXRatesAPI ignores `?base=EGP` and returns `base: "USD"`, `latest()` never finds the cached row and reports conversion unavailable.
   - **Fix:** Read newest snapshot independent of base and cross-rate via `rates[to]/rates[from]` (or verify/force `base` + include `EGP: 1`).
6. **Env & deploy defaults still `USD`:** `.env.example:19` and `render.yaml:16` (`PLATFORM_CURRENCY=USD`), plus Swagger examples (`payments.controller.ts:87`, `refunds.controller.ts:35`, `admin.controller.ts:280`, `admin.dto.ts:235`).

### P1 — Functional & Rendering Gaps (From Both Audits)
- **Root layout `cookies()` breaks ISR (`§9`):** `frontend/src/app/layout.tsx:79` → `serverApiFetch('/api/auth/me')` defeats `revalidate=60` on `/`, `/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`.
- **Page-2+ comment deletion fails (`BLG-07`):** `frontend/src/features/blog/public-deletion-actions.ts:27-32` rejects comments not in page 1.
- **Itinerary `grandTotalMinor` currency mixing (`ITN-14`, `ITN-18`, `ITN-27`, `ITN-28`):** `backend/src/itineraries/common/recalculate.ts:207-226` sums unconverted platform-currency `actualTotal` with converted `plannedTotal + transportMinor`, and `itineraries.service.ts:607-609` labels it in `displayCurrency` in the PDF.
- **Clone drops activity images (`ITN-21`):** `backend/src/itineraries/itineraries.service.ts:878` sets `images: []`.
- **Optional city-group subtotal conversion note (`ITN-09`, `ITN-18`):** `recalculate.ts:111` returns `subtotalByCurrency` per original currency instead of converting to `displayCurrency`.
- **Missing `Tool:` field & 12/12–12/14 entries in `AI_PROMPTS.txt` (`§11.1`)** + **uncommitted/unmerged work on `feature/M2-UI-01-itinera-foundation` (`§10`, `§13.2`)**.

### P2 — Remaining Edge Cases
- `flight-detail.tsx:165` drops passenger counts on `/flights/book`; `reports.service.ts:281-285` orphans post images on admin delete; `refunds.service.ts:332-338` leaves multi-slice refunds `pending` after error; `payments.module.ts:63-65` silently falls back to `LocalStripeAdapter`; `stay-review-panel.tsx:57` caps review lookup at 500; `moderator/hotel/page.tsx:92` claims check-in/out times gate booking; `seed.service.ts:318` sets `mustChangePassword: false` on demo hotel moderator; `backend/src/modules/auth/lockout.ts:16-43` unused helpers.

---

## 4. Recommended Fix Waves (Minimal Path to 100% Evaluation Readiness)

1. **Wave 1 — `EGP` & Functional Compliance Fixes:**
   - Replace frontend `'USD'` hardcodes + `money.ts` constant with backend-driven `platformCurrency`; add `currency` to notification & admin-booking DTOs; bump hotel price slider max for EGP; fix `fx.service.ts` base lookup; fix `layout.tsx` ISR, `public-deletion-actions.ts` comment delete, `recalculate.ts` `grandTotalMinor`, `itineraries.service.ts` clone images, and P2 edge cases.
2. **Wave 2 — Evaluation Seeding & Reset Infrastructure:**
   - Import the full official reference CSVs (`Countries`, `Cities`, `Airports` incl. `LXR`/`luxor`, `Attractions` with original IDs).
   - Build `seed:eval -- --date D` + `seed:reset` (plus re-apply helper for `U4`, `HOLD-F5`, `FB7`, `HB3`, `S1`) seeding every row in `Evaluation Seeding Data.xlsx` with real Stripe test PaymentIntents (`STR`).
3. **Wave 3 — Optional Hygiene & Submission Release:**
   - Optionally delete the 9 dead files, fix the 1 lint warning (`theme-toggle.tsx:74`), consolidate media URL normalizers, update `AI_PROMPTS.txt` & `.gitignore`, commit cleanly, PR to `develop`, and merge `develop → main`.
