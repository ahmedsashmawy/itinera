# Ultra-Deep Project Audit — 2026-12-14

**Scope:** Entire repository (`feature/M2-UI-01-itinera-foundation` @ `3f34ef8`, including uncommitted working-tree changes) audited against `docs/requirements/Project Description Markdown/Project_Description.md` and `docs/requirements/Requirements.xlsx` (104 mandatory + 11 bonus requirements).  
**Method:** 10 parallel read-only OpenChamber sessions (`opencode/hy4-flash-free`, folder `Ultra Deep Audit 2026-12-14`), local static checks (`backend` lint/build, `frontend` typecheck/lint), and direct source verification of all P0/P1 and key P2 findings. No production files were modified or deleted during this audit.

---

## 1. Executive Summary & Scoreboard

| Area | Result | Notes |
|---|---|---|
| Mandatory Requirements (`ACC`, `FLT`, `HTL`, `PAY`, `ITN`, `BLG`, `GEN`) | **102 / 104 Met · 2 Partial** | Partial: `ITN-14/18` currency mixing in `grandTotalMinor`; `BLG-07` deleting page-2+ comments fails client check. |
| Bonus Requirements | **11 / 11 Implemented** | `ACC-02` gated off by default (`EMAIL_VERIFICATION_REQUIRED=false`); `ITN-27` shares the `grandTotalMinor` currency-mixing bug when display ≠ USD. |
| §8 Backend API Endpoints | **120 / 120 OpenAPI paths present** | `openapi.json`, `endpoints.csv` (146 rows), and `frontend/src/lib/api/schema.d.ts` are in sync. |
| §9 Next.js Rendering Strategy | **Global ISR regression (P1)** | Root layout (`layout.tsx:79`) reads cookies on every request, opting all 4 `revalidate=60` pages into dynamic rendering. |
| Backend Lint (`npm run lint`) | **PASS** (0 errors) | — |
| Backend Build (`npm run build`) | **PASS** | — |
| Frontend Typecheck (`npm run typecheck`) | **PASS** | — |
| Frontend Lint (`npm run lint`) | **PASS** (0 errors, **1 warning**) | Unused `selected` in `frontend/src/components/shared/theme-toggle.tsx:74`. |
| Submission / Git / Deliverables (§5.1, §10–§13) | **Needs Action (P0/P1)** | 228+ uncommitted modified files, stale `AI_PROMPTS.txt` (missing `Tool:` + post-12/11 work), 8-row seed CSVs vs official dataset parity, `develop → main` pending. |

---

## 2. P0 — Critical Deliverable & Process Gaps

### P0-1 — Final frontend work and run-5 fixes are uncommitted & unmerged (`§10`, `§13.2`)
- **Evidence:** Worktree has ~228 modified tracked files + untracked files on `feature/M2-UI-01-itinera-foundation` (`3f34ef8`, ahead 2 of `origin`, while `develop` is at `5436bab` and `origin/main` is at `47fc513`).
- **Impact:** Evaluating `develop` or `main` excludes all recent UI foundation work and run-5 fixes.
- **Fix:** After completing the fix & cleanup waves below, commit clean conventional commits (excluding `.openchamber/` and `travel-booking-platform-submission.zip`), push, PR to `develop`, and merge `develop → main` for final submission.

---

## 3. P1 — Functional, Compliance & Rendering Gaps

### P1-1 — Root layout calls `cookies()` globally, defeating ISR on all 4 `revalidate=60` pages (`§9`)
- **Evidence:**
  - `frontend/src/app/layout.tsx:79`:
    `const session = await serverApiFetch<UserProfile>('/api/auth/me');`
  - `frontend/src/lib/api/server.ts:25-26`:
    `const cookieStore = await cookies();` / `const cookieHeader = cookieStore.toString();`
  - `frontend/next.config.ts:9-12`: no `cacheComponents` / PPR configured.
- **Impact:** `cookies()` in the shared root layout forces per-request dynamic rendering across the whole route tree, defeating `export const revalidate = 60` on `/`, `/blog/[id]`, `/authors/[id]`, and `/itineraries/public/[id]` (even though those pages themselves cleanly use cookie-free `publicIsrFetch`). It also duplicates the client `AuthProvider` `/api/auth/me` call.
- **Fix:** Remove the server-side `serverApiFetch('/api/auth/me')` from `layout.tsx:79-81` and let `AuthProvider` resolve the session on mount (with `initialUser` defaulting to `undefined`), OR isolate the cookie read in a `<Suspense>` boundary with `cacheComponents: true` if supported cleanly by Next 16. Verify with `next build` route output (`○` / `●` ISR markers).

### P1-2 — Deleting your own comment fails on page 2+ (`BLG-07`)
- **Evidence:**
  - `frontend/src/features/blog/public-deletion-actions.ts:27-32`:
    `const post = await blogRequest<Pick<PostDetail, 'comments'>>('/api/posts/${postId}', { cache: 'no-store' });`
    `if (!post.data.comments.some((item) => item.id === commentId.toLowerCase())) return notFound('Comment not found.');`
- **Impact:** `/api/posts/:id` only inlines page 1 (first 10 comments), while `post-interactions.tsx` loads pages 2+ via `GET /api/posts/:id/comments?page=N`. Clicking Delete on any comment from page 2+ fails on the client before `DELETE /api/comments/:id` is even sent.
- **Fix:** Remove lines 26–32 in `frontend/src/features/blog/public-deletion-actions.ts` and call `DELETE /api/comments/${commentId}` directly (backend `blog.service.ts:377-382` already enforces ownership and returns 404 otherwise).

### P1-3 — Itinerary `grandTotalMinor` mixes unconverted platform-USD booking actuals with display-currency totals (`ITN-14`, `ITN-18`, `ITN-27`)
- **Evidence:**
  - `backend/src/itineraries/common/recalculate.ts:207-210,226`:
    `const v = link.amountMinor;` (stored in platform currency USD, never converted)
    `grandTotalMinor: plannedTotal + actualTotal + transportMinor,`
  - `frontend/src/features/itineraries/components/budget-breakdown-panel.tsx:92-95`: renders `totals.grandTotalMinor` with `currency={totals.displayCurrency}`.
- **Impact:** When `displayCurrency !== PLATFORM_CURRENCY` (e.g., EUR or JPY), USD minor units are summed directly into EUR/JPY minor units and labelled in `displayCurrency`.
- **Fix:** Either exclude `actualTotal` from the converted `grandTotalMinor` (keeping the separate `Bookings (USD)` card), OR convert `actualTotal` to `displayCurrency` for display aggregation only via `crossRate` while leaving the stored `linkedBookings[].amountMinor` unconverted per `PAY-04`.

### P1-4 — `AI_PROMPTS.txt` missing mandatory `Tool:` field and post-12/11 entries (`§11.1`)
- **Evidence:**
  - `AI_PROMPTS.txt:7-15`: template omits `Tool:`; 0 `Tool:` lines in the entire 901-line file.
  - `AI_PROMPTS.txt:893`: last entry is `2026-12-11`, missing `07a9dc2` (12/12) and `637c07d`/`3f34ef8` (12/13) UI foundation & critique fixes.
- **Fix:** Update template to include `Tool:`, append a dated backfill/correction note for prior entries if policy prohibits editing earlier entries, and log all 12/12–12/14 work with `Tool:` and requirement IDs.

### P1-5 — Reference dataset parity & evaluation configuration (`§5.1`, `Evaluation Seeding Data.xlsx`)
- **Evidence:** `backend/seed/data/{Airports,Countries,Cities,Attractions}.csv` each have only 8 rows; `.env.example:19` has `PLATFORM_CURRENCY=USD` while `docs/requirements/Evaluation Seeding Data.xlsx` notes official dataset IDs, `PLATFORM_CURRENCY=EGP`, and a date-driven seed/reset script.
- **Fix (confirm with user before changing seed/currency):** Verify whether the 8-row CSVs should be expanded to the full official Google Sheet dataset and whether `.env.example` should stay `USD` (`PAY-04`) or switch to `EGP` for evaluation.

---

## 4. P2 — Wiring Edge Cases, Hygiene & Code Quality

### Functional / Wiring P2s
1. **Detail-page "Select cabin" drops passenger counts (`FLT-12`, `FLT-17`):** `frontend/src/features/flights/flight-detail.tsx:165` links to `/flights/book?flightId=${flightId}&cabinId=${cabin.id}` without `adults`/`children`/`infants` (defaulting to 1 adult in `params.ts:207`). Fix: preserve `adults`, `children`, `infants`, `returnTo` query params through the detail link.
2. **Clone drops activity images (`ITN-21`, `ITN-12`):** `backend/src/itineraries/itineraries.service.ts:878` sets `images: []` when cloning an itinerary instead of copying `images: [...activity.images]`.
3. **Admin post deletion orphans uploaded images (`GEN-10`, `BLG-10`):** `backend/src/modules/reports/reports.service.ts:281-285` deletes `comments` and `likes` when deleting a post, but does not delete its `images` / `Media` rows (unlike `blog.service.ts:340-342`).
4. **Multi-slice refund recovery gap (`PAY-03`):** `backend/src/modules/payments/refunds.service.ts:332-338` aborts `issueRecordedAll` on the first thrown slice, leaving remaining `pending_` slices stuck because `retryFailedRefunds` (`:447-452`) only queries `status: 'failed'`. Fix: catch per slice and mark unattempted/failed slices `failed` with `nextRetryAt`.
5. **Silent `LocalStripeAdapter` fallback (`PAY-01`):** `backend/src/modules/payments/payments.module.ts:63-65` silently falls back to in-memory `LocalStripeAdapter` whenever `STRIPE_SECRET_KEY` is absent in any environment. Fix: restrict `LocalStripeAdapter` to `NODE_ENV === 'test'` or explicit `ALLOW_LOCAL_STRIPE=true`.
6. **Hotel `findMyReview` 500-review cap (`HTL-23`):** `frontend/src/features/hotel-bookings/stay-review-panel.tsx:57` calls `fetchAllPages` (capped at 50 pages / 500 reviews), which would miss an author's review on a hotel with >500 reviews. Fix: add `GET /api/hotel-bookings/:id/review` or remove the 50-page cap here.
7. **Hotel moderator UI claims check-in/out times gate booking (`HTL-09`):** `frontend/src/app/moderator/hotel/page.tsx:92` states *"Until both are set the hotel cannot take bookings"*, but backend search and hold creation do not block unset times. Fix: soften copy (since HTL-09 doesn't mandate a gate) or enforce in backend.
8. **Hardcoded `'USD'` in frontend components (`PAY-04`):** `flight-detail.tsx:295,428`, `flight-booking-detail.tsx:491`, `notification-bell.tsx:53-54`, `notifications-inbox.tsx:46-47`, `booking-summary.tsx`, `budget-breakdown-panel.tsx:105-107` hardcode `'USD'` instead of `PLATFORM_CURRENCY` (or backend-provided currency).

### Cleanups, Dead Code & Hygiene (Do NOT delete without confirmation)
- **Lint warning (1):** `frontend/src/components/shared/theme-toggle.tsx:74` (`selected` assigned and unused).
- **Confirmed dead frontend files (0 imports repo-wide):**
  - `frontend/src/components/shared/image-crop-dialog.tsx`
  - `frontend/src/components/shared/itinera-map.tsx`
  - `frontend/src/components/shared/story-editor.tsx`
  - `frontend/src/components/ui/accordion.tsx`
  - `frontend/src/components/ui/scroll-area.tsx`
- **Confirmed dead backend files:**
  - `backend/src/hotel-bookings/hotel-booking.types.ts` (0 refs)
  - `backend/src/modules/audit/audit.types.ts` (0 refs)
  - `backend/src/modules/flights/adapters/local-flight-inventory.adapter.ts` (0 refs)
  - `backend/src/hotel-bookings/payments-unavailable.adapter.ts` (only referenced by its own unit test `payments-unavailable.adapter.spec.ts`, not wired in `HotelBookingsModule`)
- **Dead functions / methods:**
  - `backend/src/modules/auth/lockout.ts:5-43` (`isLocked`, `recordFailure`, `LockState`, `FailureResult` unused; `auth.service.ts` reimplements inline)
  - `backend/src/modules/auth/auth.service.ts:211-213` (`logout(sessionId)` unused)
  - `backend/src/modules/admin/providers.service.ts:157-165` (`releasePendingHolds()` unused)
  - `backend/src/itineraries/itineraries.service.ts:12,1393-1398` (`mapPage` + `Paginated` import unused)
  - `backend/src/modules/notifications/notifications.service.ts:61` (`static readonly pageSize` unused)
  - `backend/src/modules/reference/reference.service.ts:43-48` (`listAirports`, `listAttractions` unpaginated & unused)
  - `backend/src/modules/flights/flight-vocabulary.ts:38` (`SEGMENTS_BY_TYPE` unused)
  - `frontend/src/features/itineraries/components/flight-finder.tsx:105-109` & `app/itineraries/[id]/edit/page.tsx:43` (unused `airports` prop + unnecessary fetch); same unused `airports` prop in `flight-search-bar.tsx:60` / `flights/page.tsx:80`.
  - Dead exports in used frontend files: `WORDMARK_ASPECT`, `FLIGHT_STATUS_LABELS`, `LINKABLE_STATUSES`, `listMyItineraries`, `ActivityImageResult`, `DayValues`/`BudgetValues`/`TransportValues`, `CITY_LIGHTS_LL`/`cross3`, `apiClient`, `BookingCheckoutPanel` wrapper, plus unused shadcn sub-exports (`AlertDialogTrigger`, `DialogClose`, `DropdownMenuPortal`, `SelectGroup`, `SheetClose`).
- **Duplicate logic:**
  - **6 divergent media URL normalizers** across `hotel-format.ts:18`, `hotel-search-query.ts:214`, `post-summary.ts:13`, `public-itinerary-card.tsx:22`, `editor-day-card.tsx:60`, `itinerary-day-view.tsx:35` → consolidate into `frontend/src/lib/format/media.ts`.
  - Duplicate `toIsoDate`/`parseIsoDate`/`nightsBetween` across `hotel-search-query.ts`, `hotel-booking-model.ts`, `hotel-format.ts`.
  - Duplicate `platformCurrency()` helper in `payments.service.ts:427-429` and `refunds.service.ts:585-587`.
  - Duplicate `DELETED_USER` fallback in `blog.service.ts:99` vs `user-profile.ts:56-58`.
- **Stale comments & docs:**
  - `backend/src/database/schemas/audit-log.schema.ts:20-21` ("six actions" vs 9 in `AUDIT_ACTIONS`)
  - `backend/src/database/schemas/notification.schema.ts:37-38` ("five payload keys" vs 6 in `NOTIFICATION_PAYLOAD_KEYS`)
  - `backend/src/hotel-bookings/booking/status-transition.ts:12-13` (stale `TODO(P7)`)
  - `backend/src/itineraries/common/recalculate.ts:150-151` (stale reconciliation comment)
  - `README.md:9` and `docs/frontend/routes.csv` list 46 routes vs 50 actual `page.tsx` routes (missing `/help`, `/privacy`, `/terms`, `/admin/reports/itinerary/[id]`).
  - `docs/plan-m2/README.md:71` & `docs/audit/ui-2026-12-11/01-foundation.md` reference unused `accordion`/`scroll-area`/`story-editor`/`image-crop-dialog`.
- **Env / Git hygiene:**
  - `.env.example:17` `STRIPE_PUBLISHABLE_KEY` is unused in `backend/src`; `E2E_MONGODB_URI`, `CI`, `PLAYWRIGHT_BASE_URL` are used in test configs without `.env.example`/`.env.test.example` entries.
  - Root `.gitignore` does not ignore `.openchamber/` or `travel-booking-platform-submission.zip` (5.9 MB untracked archive in root).

---

## 5. Unverified (Runtime-Only)

- Backend unit/E2E suites, frontend Vitest/Playwright suites, and `next build` route output manifest (`○` static vs `ƒ` dynamic) were not executed in this read-only audit.
- Live MongoDB Atlas indexes, replica-set transaction write conflicts, 30 s scheduler sweeps (`ENABLE_SCHEDULER`), live Stripe test-mode webhooks, live FXRatesAPI responses, and SMTP mail delivery were not executed.
- Local `.env` / `.env.local` contents were intentionally not read.
