# Frontend Conventions (Milestone 2)

Every Next.js route, component, and hook in Milestone 2 follows this contract alongside [`docs/PLAN_M2.md`](PLAN_M2.md) and [`docs/api-conventions.md`](api-conventions.md).

---

## 1. API Transport & Same-Origin Cookie Proxy

- **Next.js `rewrites()` (`frontend/next.config.ts`):**
  - `/api/:path*` -> `${BACKEND_INTERNAL_URL}/api/:path*`
  - `/uploads/:path*` -> `${BACKEND_INTERNAL_URL}/uploads/:path*`
  Browser code always calls relative `/api/...` and `/uploads/...` URLs. Never hardcode `http://localhost:3000` inside components or expose internal backend secrets to `NEXT_PUBLIC_*`.
- **Typed Browser Client (`frontend/src/lib/api/client.ts`):**
  - Exports `apiClient` (`openapi-fetch` + `paths` from `frontend/src/lib/api/schema.d.ts`, generated from `docs/api/openapi.json`) and `apiFetch<T>(path, init?)` (handles JSON headers, automatic `POST /api/auth/refresh` retry once on `401` outside `/api/auth/*`, and typed `ApiRequestError` throws).
  - Always sends `credentials: 'include'`.
  - Never invent hand-written response types for backend payloads when `components['schemas']` or `paths[...]` exists in `schema.d.ts` (note `schema.d.ts` types request bodies and query params; for response shapes where `openapi.json` is example-only, follow the verified §4 contracts in `docs/plan-m2/P<n>.md`).
- **Typed Server Helpers (`frontend/src/lib/api/server.ts`):**
  - `serverApiFetch<T>(path, init?)`: used in Server Components (`SSR` routes) to fetch authenticated or per-request data. Reads `await cookies()` and explicitly forwards the `cookie` header to `${BACKEND_INTERNAL_URL}/api/...` with `cache: 'no-store'`.
  - `publicIsrFetch<T>(path, revalidateSeconds = 60)` and `publicIsrFetchAll<T>(path, revalidateSeconds = 60)`: used in **Public ISR Routes** (`/`, `/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`) as plain cookie-free `fetch` helpers with `next: { revalidate }` — **never call `serverApiFetch()`, `cookies()`, or `headers()` in ISR Server Components**, or Next.js silently opts out of static caching into dynamic rendering.

---

## 2. Authentication, Sessions & `ACC-10` Return-to-Action

- **No browser token storage (`ACC-19`):** Never read or write `localStorage` or `sessionStorage` for JWTs, sessions, passwords, or auth flags.
- **Session source of truth (`ACC-04`):** Read the active user from `GET /api/auth/me` (returning `id`, `name`, `email`, `role`, `preferredCurrency`, `mustChangePassword`, `providerType`, `providerId`, `emailVerifiedAt`).
- **Temporary-password gate (`ACC-07a`):** When `user.mustChangePassword === true`, redirect immediately to `/change-password` and block navigation to other protected screens until `PATCH /api/auth/change-password` succeeds.
- **Return-to-action flow (`ACC-10`):**
  - When a guest triggers a restricted action (booking a flight/hotel, leaving a review, posting/commenting/liking/reporting, cloning an itinerary) OR receives HTTP `401 AUTH_REQUIRED`:
  - Redirect to `/login?next=<encodeURIComponent(currentPathWithSearchParams)>`.
  - Sanitize `next` on `/login`: allow **only relative paths** starting with single `/` (reject `//`, `http:`, `https:`, `javascript:`), defaulting to `/` (or role home `/admin`, `/moderator/airline`, `/moderator/hotel`).
  - Handle pending action state via query params (preserved via `nuqs`) or clean callback so the user returns to the exact search/flight/hotel/post context.

---

## 3. Error Envelope, Validation & Confirmation UX

- **Backend Error Envelope (`api-conventions.md` §6):**
  ```json
  { "statusCode": 400, "error": "VALIDATION_FAILED", "message": "...", "details": [{ "field": "email", "issue": "..." }] }
  ```
- **Form Validation (`GEN-02`):**
  - Validate client-side with `zod` + `@hookform/resolvers` before submitting requests.
  - Keep backend errors mapped onto exact React Hook Form fields via shared `applyApiErrors(form, apiError)`: `details[].field -> form.setError(field, { message: issue })`, falling back to form-level alert or `toast.error(message)`, and pair multi-field forms (>= 2 errors) with `<FormErrorSummary />` (`@/components/shared/form-error-summary`).
- **Domain Error Codes:**
  - `EMAIL_NOT_VERIFIED` (`403`): render inline verification banner with one-click resend button (`POST /api/auth/resend-verification`).
  - `ACCOUNT_LOCKED` (`403`): display clear lockout notice without clearing user email field.
  - `HOLD_EXPIRED` (`409`): explain seats/rooms returned to inventory and offer one-click return to search with previous query params preserved.
  - `INSUFFICIENT_SEATS` / `ROOM_UNAVAILABLE` (`409`): prompt refreshing live availability cleanly.
  - `VERSION_CONFLICT` (`409` on itinerary reorder/policy change): refresh latest server snapshot and display clear recovery prompt.
- **Destructive Action Confirmation (`GEN-03`):** Every delete, deactivate, suspend, hide, or booking-cancel button **must** pass through `<ConfirmDialog />` before sending the mutation. Booking cancellation first requests `{ confirm: false }` refund preview, displays the exact `refundPercent`, `refundMinor`, and `feeMinor` in the dialog, and sends `{ confirm: true }` only on confirmation.
- **Empty, Loading, & Error States (`GEN-16`, `GEN-04`):** Every route provides a `loading.tsx` skeleton using `<PageLoading variant="..." label="..." />` (`@/components/shared/page-loading`, with root `<DynamicRouteLoading />` fallback) to prevent layout shifts, plus an `error.tsx` recovery boundary; every empty search/list renders `<EmptyState />` with an action link rather than blank space.

---

## 4. Money, Timezones, & Domain Formatting

- **Money (`PAY-04`):** Always format integer `*Minor` values through `formatMoney(amountMinor, currency)` (`frontend/src/lib/format/money.ts`). `JPY` uses 0 decimal places; `USD`/`EUR`/`GBP`/`EGP` use 2. Never hardcode `/ 100` anywhere in components.
- **Airport Timezones (`GEN-06`):** Always format `departureUtc` and `arrivalUtc` using the returned `departureTimeZone` / `arrivalTimeZone` IANA string via `formatInTimeZone(utcIso, timeZone)` (`frontend/src/lib/format/dates.ts`), displaying local clock time + timezone abbreviation/city label (`08:30 EET · Africa/Cairo`). Never render raw UTC strings to travelers.
- **Hotels Dates & Occupancy (`HTL-08`):** Hotel `checkIn` / `checkOut` are `YYYY-MM-DD` calendar dates (half-open `[from, to)` intervals). Moderator room grids show color-coded status (`Available`, `Booked` with reservation reference link, `Blocked`) using semantic design tokens.
- **Plain-Text Blog Body (`BLG-01`..`09`):** Because the backend slices `posts.body` directly (`$substrCP` 200 chars) for excerpts, keep blog authoring in a clean plain-text `<Textarea />` with live character count rather than storing HTML or raw Markdown markup.
- **Binary Downloads (`FLT-23`, `FLT-29`, `ITN-28`):** Trigger downloads via native anchor/fetch-blob helper handling `Content-Type` and `Content-Disposition` cleanly, surfacing JSON error toast if the server returns 4xx/5xx.

---

## 5. Design System, Motion, Accessibility & Responsive Targets

- **Visual Craft (`DESIGN.md`), Icons & Dark Theme:** Follow the locked editorial travel design system tokens (Light + Obsidian Atlas `.dark`) in `frontend/DESIGN.md` and `globals.css`. No purple/indigo SaaS gradients, no hardcoded hex colors in feature components (check with `token-mapping`), no cluttered cards. Use `@phosphor-icons/react` (`lucide-react` is uninstalled; import from `@phosphor-icons/react/dist/ssr` in Server Components). Persist theme preference only via the `meridian-theme` cookie (`ThemeProvider`, zero `localStorage`), read `useTheme().resolvedTheme` from `@/lib/theme/theme-context` for Stripe `<Elements>` appearance, and use CSS variables in Recharts so dark mode renders cleanly.
- **Notifications Toaster:** One root `<Toaster />` (`sonner`) mounted once via `MotionProvider` in `frontend/src/app/layout.tsx` (theme-synced to `resolvedTheme`). Never mount a second `<Toaster />`.
- **Animation Rules:** Animate only composite properties (`transform`, `opacity`, `clip-path`), use `m` from `motion/react` inside the root `<LazyMotion features={domAnimation}>`, reuse `@number-flow/react` helpers (`AnimatedMoney`, `AnimatedCountdown`) from `@/components/shared/motion-primitives`, keep interactive feedback snappy (`150–250ms`, ease-out), honor `prefers-reduced-motion`, and maintain **zero Cumulative Layout Shift (CLS)** on skeletons, drawers, and tabs.
- **Accessibility & Responsive Grid (`GEN-16`, `GEN-17`):**
  - WCAG 2.2 AA contrast (`>= 4.5:1`), visible focus rings (`focus-visible`), keyboard support for every interactive control (reuse `<SortableList />` from `@/components/shared/sortable-list` for `ITN-08` itinerary day reorder with accessible up/down buttons alongside `@dnd-kit` drag handles, and `<MeridianBarChart />` / `<MeridianChartFrame />` from `@/components/shared/meridian-chart` for `BON-01` admin analytics).
  - Verify every page at **390px** (mobile), **768px** (tablet), and **1280px** (desktop) with zero horizontal overflow.

---

## 6. Git, PR & AI Log Hygiene

- **Branch naming:** Create your own personal branch off latest `develop` (`git checkout develop && git pull origin develop && git checkout -b feature/M2-<REQ-ID>-<description>` or `fix/M2-<REQ-ID>-<description>`). Commit daily, keep your branch synced with `develop`, and **never** commit or push directly to `develop` or `main`.
- **Commits:** Conventional Commits (`feat(m2/FLT-11): implement flight search filters`).
- **PR Checks:** Pull requests target `develop`, include `npm run typecheck && npm run lint && npm run build` output, screenshot/Playwright notes, `.github/PULL_REQUEST_TEMPLATE.md` checklist, and an `AI_PROMPTS.txt` entry (Section 11 format, zero secrets).
- **Reviewers:** Sayed reviews all PRs; Mohannad (P5) reviews Sayed's PRs.
