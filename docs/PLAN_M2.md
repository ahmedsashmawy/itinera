# Milestone 2 — Travel Planning & Booking Platform (Next.js Frontend & Cloud Integration)

8 members, all active, Sayed (P1) leads · Next.js 16 (App Router + TypeScript + Tailwind v4) + NestJS + MongoDB Atlas · M2 deadline **Fri 11/12/2026**.

Ground truth, in order:
1. [`docs/requirements/Requirements.xlsx`](requirements/Requirements.xlsx) (§14 makes it authoritative: 104 Mandatory = 169 pts + 11 Bonus = 21 pts, 190 total).
2. [`docs/requirements/Project Description Markdown/Project_Description.md`](requirements/Project%20Description%20Markdown/Project_Description.md) (§7.2 Milestone 2, §7.3 Cloud Deployment Bonus, §9 Next.js Rendering Requirements, §10 Git Workflow, §11 AI Usage Policy, §13.2 M2 Deliverables).
3. [`docs/api/openapi.json`](api/openapi.json) & [`docs/api-conventions.md`](api-conventions.md) (locked backend contract).
4. [`docs/frontend/routes.csv`](frontend/routes.csv) & [`docs/frontend-conventions.md`](frontend-conventions.md) (frontend route, rendering, and UI contract).

---

## 0. Principles carried forward from Milestone 1

1. **All 104 mandatory UI workflows + all 11 bonus UI workflows are scoped cleanly, mandatory-first.** Nobody begins wiring a bonus surface until their own mandatory routes in [`docs/frontend/routes.csv`](frontend/routes.csv) are merged and Playwright-verified.
2. **Backend is complete and locked.** Do not add, remove, or reshape NestJS endpoints casually inside frontend PRs. All OpenAPI types flow from [`docs/api/openapi.json`](api/openapi.json) into `frontend/src/lib/api/schema.d.ts`.
3. **Every requirement ID is traced.** Like M1 (`[M2][P<n>] <ID> - ...`), cite requirement IDs in GitHub issues, branches (`feature/M2-<ID>-<slug>`), Conventional Commits, PR descriptions, and `AI_PROMPTS.txt`.
4. **No lane drops.** Each teammate keeps the exact same 104 mandatory + 11 bonus requirement IDs from M1 ([`docs/plan-m2/README.md`](plan-m2/README.md)). P5 (Mohannad) pairs with P1 (Sayed) at Gate A to establish the visual design system and continues reviewing Sayed's own PRs.
5. **Rendering discipline (§9).** Never default entire pages to `"use client"`. Follow [`docs/adr/0009-rendering-strategy-matrix.md`](adr/0009-rendering-strategy-matrix.md) (`ISR`, `SSR`, `SSR+Client`, `Client` islands) and justify every route's rendering choice.
6. **Cookie discipline (`ACC-19`).** Zero tokens in `localStorage` or `sessionStorage`. Proxy `/api/*` and `/uploads/*` through Next.js rewrites and forward `Cookie` headers explicitly in Server Components via `serverApiFetch()` ([`docs/adr/0008-nextjs-bff-cookie-forwarding.md`](adr/0008-nextjs-bff-cookie-forwarding.md)).

---

## 1. Schedule & Gates (Mon 07/12 – Fri 11/12/2026)

| Gate / Cutoff | Deadline | Exit Criteria | Runner / Approver |
|---|---|---|---|
| **Gate A** | **Mon 07/12 22:00** | `frontend/` Next.js 16 scaffold merged on `develop`: `next.config.ts` rewrites (`/api/*`, `/uploads/*`), `openapi-typescript` generated `schema.d.ts`, `serverApiFetch()` / `publicIsrFetch()` / `publicIsrFetchAll()`, `apiClient`, auth provider (`/api/auth/me`, `ACC-10` `?next=`, `mustChangePassword`), `DESIGN.md`, Tailwind v4 Light + Obsidian Atlas `.dark` tokens (`ThemeProvider`), `MotionProvider`, 27 `shadcn/ui` primitives + 9 Kibo UI widgets (incl. `<KiboDropzone />`, gallery `<KiboImageZoom />`), 16 shared components (`AppShell`, `<ConfirmDialog />`, `<EmptyState />`, `<PageLoading />` / `<DynamicRouteLoading />`, `<FormErrorSummary />`, `<CopyButton />`, `<MeridianBarChart />`, `<SortableList />`, `motion-primitives`, `reference-selects`), `tests/theme-a11y.spec.ts`, `/` landing page, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/change-password`, `/profile`, and `<ResetUserPasswordButton />`; **P2** merges `<ImageUploadField />`, `<NotificationBell />`, `<ReportContentButton />`; **P7** merges `<BookingCheckoutPanel />` (`PaymentElement` + policy acceptance). | Sayed (P1) + Mohannad (P5) |
| **Gate B** | **Tue 08/12 18:00** | `npx playwright test tests/gate-b.spec.ts` passes on `develop`: guest flight + hotel search -> `ACC-10` login redirect & return -> flight hold + passenger completion -> hotel multi-room hold -> policy acceptance -> Stripe checkout webhook confirm -> booking detail (`/bookings/flights/[id]`, `/bookings/hotels/[id]`) -> tier refund preview & cancel. | Sayed (P1) pastes run summary in Gate B issue |
| **Mandatory Cut-off** | **Thu 10/12 12:00** | All 104 mandatory UI workflows integrated cleanly across `/` + 45 app routes. If behind at 12:00, apply **§5 Cut Ladder** immediately. | Team + Sayed |
| **Bonus Cut-off** | **Thu 10/12 18:00** | All 11 bonus UIs verified (`BLG-13`, `HTL-26`, `BON-02`, `ITN-28`, `BON-01`, `ACC-07`, `ACC-02`, `GEN-01-B`, `ITN-27`, `FLT-27`, `FLT-28`). Any unmerged bonus blocking stability is dropped. | Sayed |
| **RC & Cloud Rehearsal** | **Thu 10/12 22:00** | Full responsive audit (`390px`, `768px`, `1280px`), `typecheck` + `lint` + `build` + Playwright smoke green, Render + Vercel live rehearsal passes, `v2.0-rc` tagged. | Sayed |
| **Submission** | **Fri 11/12** | Bugfixes only; final `develop -> main` merge commit (never rebase), README + `AI_PROMPTS.txt` verified. | Sayed |

---

## 2. Locked Frontend Stack (`frontend/`)

No teammate adds ad-hoc UI libraries or alternative state/form packages without a Gate PR.

| Category | Locked Package | Notes / Purpose |
|---|---|---|
| Framework | `next@16.5`, `react@19`, `typescript` (`strict: true`) | App Router; async `cookies()`, `headers()`, `params`, `searchParams` |
| Styling & Base UI | `tailwindcss@4`, `shadcn/ui` (Radix UI base), `@phosphor-icons/react`, `motion`, `@number-flow/react`, `sonner` | Obsidian Atlas cookie-backed dark theme; single `<Toaster />` mounted once via `MotionProvider` in root `layout.tsx` |
| Complex UI Widgets | 9 cherry-picked **Kibo UI** components | `dropzone`, `rating`, `tags`, `combobox`, `calendar`, `choicebox`, `status`, `image-zoom`, `table` |
| API Contract | `openapi-typescript`, `openapi-fetch` | Types generated directly from `docs/api/openapi.json` |
| URL & Server State | `nuqs`, `@tanstack/react-query` (client islands only) | SSR + URL filters use `nuqs`; live client islands use TanStack Query |
| Forms & Tables | `react-hook-form`, `zod`, `@hookform/resolvers`, `@tanstack/react-table` | Field-level client + backend `details[]` error mapping (`GEN-02`) |
| Domain Widgets | `@stripe/stripe-js`, `@stripe/react-stripe-js`, `@dnd-kit/core`, `@dnd-kit/sortable`, `recharts`, `date-fns`, `react-day-picker` | Stripe Elements, itinerary day drag-and-drop (plus keyboard buttons), admin analytics charts, tz/calendar helpers |
| Verification | `@playwright/test`, `@axe-core/playwright`, `vitest`, `@testing-library/react` | Gate B E2E, accessibility checks, component checks, responsive/CLS audits |

**Explicitly excluded:** Tiptap/Quill rich-text HTML editors (backend blog excerpts slice raw `posts.body` via `$substrCP`), `localStorage`/`sessionStorage` token storage, `next-themes` (`localStorage`-based; Obsidian Atlas dark theme is handled by our cookie-backed `ThemeProvider` with zero `localStorage`), `lucide-react` (replaced by `@phosphor-icons/react`), Redux/Zustand global stores, Base UI / Semantic UI / React-Admin / AntD / Mantine.

---

## 3. Shared-File Lock & Branch Rules

Because 8 developers work concurrently for 4 days, **shared infrastructure files are locked after Gate A**:
- `frontend/next.config.ts`
- `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/DESIGN.md`
- `frontend/src/components/ui/**`, `frontend/src/components/kibo/**`, `frontend/src/components/shared/**`
- `frontend/src/lib/**`

Feature branches **must start from latest `develop`** like Milestone 1 (`git checkout develop && git pull origin develop && git checkout -b feature/M2-<REQ-ID>-<slug>`), commit daily (Mon 07/12–Fri 11/12), sync from `develop`, and never commit directly to `main` or `develop`. Branches **must only add/edit their own route folders (`src/app/...`) and feature modules (`src/features/<domain>/...`)**. Changes to shared files require a tiny standalone `refactor/m2-...` PR targeting `develop` and reviewed by Sayed (or Mohannad for Sayed's PRs).

---

## 4. Team Ownership Partition (104 Mandatory + 11 Bonus = 190 Points)

Same exact IDs and point partition as Milestone 1:

| Lane | Member | M2 Focus Area | Mand. | Bonus | Points | Primary Owned Routes |
|---|---|---|---|---|---|---|
| **P1** | Sayed | Gate A scaffold, proxy, auth core (`login`/`register`/`profile`), ref selects, `GEN-02/05/11/12/13` + leader | 17 | 2 | 30 | `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/change-password`, `/profile` |
| **P2** | Ghamry | Media/report/notification wrappers (`ImageUploadField`, `NotificationBell`, `ReportContentButton`), notifications, admin console, `BON-01` charts, reports | 12 | 2 | 21 | `/notifications`, `/admin`, `/admin/accounts`, `/admin/moderators`, `/admin/providers`, `/admin/bookings`, `/admin/reports`, `/admin/audit-logs` |
| **P3** | Deema | Flight details (`/flights/[id]`), airline moderator hub (`/moderator/airline/**`), CSV export, `FLT-28` seat map | 12 | 1 | 21 | `/flights/[id]`, `/moderator/airline/**` (+ SeatMap UI on `/bookings/flights/[id]`) |
| **P4** | Ali | Flight search (`/flights`), hold+passenger wizard (`/flights/book`), booking detail/cancel/e-ticket PDF, `FLT-27` flight change | 9 | 1 | 22 | `/flights`, `/flights/book`, `/bookings` (flights tab), `/bookings/flights/[id]` |
| **P5** | Mohannad | Design system (`GEN-14..17`), hotel details (`/hotels/[id]`), hotel moderator rooms & availability calendar, `BON-02` favourites, `ITN-28` PDF trigger | 13 | 2 | 25 | `/` (shared), `/hotels/[id]` (catalog/policies), `/favourites`, `/moderator/hotel`, `/moderator/hotel/rooms`, `/moderator/hotel/availability` |
| **P6** | Fares | Hotel search (`/hotels`), room availability picker & multi-room booking, `/bookings/hotels/[id]`, reviews, moderator reservations, `HTL-26` | 11 | 1 | 23 | `/hotels`, `/bookings` (hotels tab), `/bookings/hotels/[id]`, `/moderator/hotel/reservations` (+ booking/review islands on `/hotels/[id]`) |
| **P7** | Abd El Hady | Stripe checkout & policy acceptance (`/checkout/[type]/[bookingId]`), blog feed/ISR posts/tags/authors/editor, `BLG-13` | 15 | 1 | 21 | `/checkout/[type]/[bookingId]`, `/blog/**`, `/tags/[tag]`, `/authors/[id]` |
| **P8** | Tala | My itineraries, day/activity/budget/FX editor, `ITN-08` DnD reorder, embedded hotel/flight finders, public explore/ISR/clone, `ITN-27` | 15 | 1 | 27 | `/itineraries`, `/itineraries/new`, `/itineraries/[id]`, `/itineraries/[id]/edit`, `/itineraries/explore`, `/itineraries/public/[id]` |
| **Total** | | | **104** | **11** | **190** | **46 App Router routes** |

---

## 5. Cut Ladder & Bonus Unlock Order

**Mandatory cut ladder (applied Thu 10/12 12:00 only if behind):**
1. Polish pass beyond core navigation/consistency (`GEN-14..17` luxury extras) — P5
2. Hotel reviews display/submission polish (`HTL-23/24`) — P6
3. Embedded itinerary hotel/flight search drawers (`ITN-25/26`) — P8
4. Blog secondary pages (`/tags/[tag]`, `/authors/[id]`, draft edits) — P7

Never cut auth/cookies (`ACC-04/19`), `ACC-10` return-to-action, flight/hotel holds, policy acceptance + Stripe checkout (`PAY-01/02`), cancellations/refunds (`FLT-26/HTL-21/PAY-03`), admin suspension/deactivation (`ACC-15/16`), or confirmation dialogs (`GEN-03`).

**Bonus unlock order (once an owner's mandatory routes + Playwright pass):**
`BLG-13` (P7) -> `HTL-26` (P6) -> `BON-02` (P5) -> `ITN-28` (P5) -> `BON-01` (P2) -> `ACC-07` (P1) -> `ACC-02` (P1) -> `GEN-01-B` (P2 email preview/hints) -> `ITN-27` (P8) -> `FLT-27` (P4) -> `FLT-28` (P3).

---

## 6. Cloud Deployment Bonus Checklist (§7.3)

Evaluation for §7.3 tests **only the deployed cloud URLs**:
- **Frontend:** Vercel (Root Directory `frontend`), env vars:
  - `BACKEND_INTERNAL_URL=https://<render-service>.onrender.com`
  - `NEXT_PUBLIC_APP_URL=https://<vercel-app>.vercel.app`
  - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...`
- **Backend:** Render Blueprint (`render.yaml`, Root Directory `backend`), env vars:
  - `APP_BASE_URL=https://<vercel-app>.vercel.app`
  - `CORS_ORIGIN=https://<vercel-app>.vercel.app`
  - `MONGODB_URI`, `MONGODB_DB`, `ENABLE_SCHEDULER=true`, Stripe test keys/webhook secret, SMTP credentials, UptimeRobot 14-min monitor on `GET /api/health`.
- **Mandatory Live Production Smoke Verification:**
  1. Register -> email verification link (`ACC-02`) -> `POST /api/auth/login` -> refresh page (SSR `await cookies()` preserves session).
  2. Upload hotel image & post image -> stored in MongoDB `media_blobs`, served over Vercel `/uploads/...` rewrite after backend restart.
  3. Complete flight booking -> Stripe test card `PaymentElement` -> Stripe webhook hits `https://<render-service>.onrender.com/api/payments/webhook` -> e-ticket PDF downloads cleanly.
  4. Itinerary FX currency conversion (`JPY` 0 decimals, `USD` 2 decimals) + Itinerary PDF export (`ITN-28`).
  5. Moderator + Admin dashboards functional on production URLs.
