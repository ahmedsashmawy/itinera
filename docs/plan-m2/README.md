# Milestone 2 - AI-Agent-Ready Team Briefs (`docs/plan-m2/`)

Eight self-contained lane briefs (`P1.md`–`P8.md`), derived from [`docs/PLAN_M2.md`](../PLAN_M2.md), [`docs/requirements/Requirements.xlsx`](../requirements/Requirements.xlsx), [`docs/frontend/routes.csv`](../frontend/routes.csv), [`docs/api/openapi.json`](../api/openapi.json), and [`frontend/DESIGN.md`](../../frontend/DESIGN.md). Every teammate hands **this `README.md` + their single `P<n>.md`** directly to their AI coding agent.

**Gate A Status:** **Built and passing (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` in `frontend/`).** The Next.js 16 scaffold, Meridian design system, `shadcn/ui` + Kibo UI kit, cookie-forwarding SSR/browser API helpers, `AuthProvider` (`ACC-10`, `ACC-07a`), `/` editorial landing page, and all 7 `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/change-password`, `/profile` routes already exist on disk.

---

## 1. Copy-Paste AI Agent Kickoff Prompt (Give to Your AI Agent)

Replace `<n>` with your lane number (`1`..`8`) and paste this prompt as your first message to your coding agent:

```text
Read these files completely before writing any code:
1. docs/plan-m2/README.md (this workspace contract, Gate A inventory, file locks, and backend/Next.js traps)
2. docs/plan-m2/P<n>.md (my entire lane scope, routes, DTO/response contracts, mount slots, and verbatim requirements)
3. docs/frontend-conventions.md
4. frontend/DESIGN.md
5. PRODUCT.md (product positioning, domain state invariants, and WCAG 2.2 AA commitments)

Rules you MUST obey:
- Use only the already-built packages, tokens, UI/Kibo/shared components, and `frontend/src/lib/api/schema.d.ts` OpenAPI types (`components['schemas']` and `paths[...]` accurately type request bodies and query parameters; most response payloads in `openapi.json` are example-only and emit `content?: never`, so rely on the verified §4 DTO & Response Contracts in `P<n>.md` and backend DTO/view files for response field names such as `.id` vs `._id` vs `.bookingId`).
- Do NOT edit Gate A shared/locked files (`frontend/next.config.ts`, `layout.tsx`, `globals.css`, `DESIGN.md`, `components/ui/**`, `components/kibo/**`, `components/shared/**`, `lib/**`) on a feature branch; edit ONLY routes/components owned by lane P<n>.
- Respect Next.js 16 async `params`/`searchParams`, cookie-free ISR rules (`publicIsrFetch`, zero `cookies()`/`headers()` in ISR pages), and React 19 / ESLint 9 compiler rules (`@tanstack/react-query` or inline promise chain with cleanup in `useEffect`; `KiboDataTable` for tables).
- Create your own personal branch off latest `develop` before editing (`git checkout develop && git pull origin develop && git checkout -b feature/M2-<ID>-<slug>`), make daily commits, and open your PR against `develop` (never commit directly to `main` or `develop`).
- Before declaring done, run in `frontend/`: `npm run typecheck && npm run lint && npm test && npm run build`, verify responsive rendering at 390px, 768px, and 1280px with zero horizontal overflow, and draft my `AI_PROMPTS.txt` entry (Section 11 format, zero secrets).
- Relevant workspace skills to read when applicable: `.agents/skills/project-frontend-contracts/SKILL.md`, `.agents/skills/impeccable/SKILL.md`, `.agents/skills/emil-design-eng/SKILL.md`, `.agents/skills/react-best-practices/SKILL.md`, `.agents/skills/token-mapping/SKILL.md`, `.agents/skills/ui-review/SKILL.md`, `.agents/skills/ai-prompts-log` (outside repo if configured).
```

---

## 2. Team Ownership Partition (104 Mandatory + 11 Bonus = 190 Points)

| Lane | Member | M2 Focus Area | Mand. | Bonus | Points | Primary Owned Routes |
|---|---|---|---|---|---|---|
| [P1](P1.md) | Sayed | Team leader, Gate A scaffold, proxy/auth, users, ref selects, shared primitives | 17 | 2 | 30 | 8 (all core built in Gate A; `/` shared with P5) |
| [P2](P2.md) | Ghamry | Media/report wrappers, notifications inbox/bell, admin console, Recharts analytics | 12 | 2 | 21 | 8 + global bell/report/upload wrappers |
| [P3](P3.md) | Deema | Flight detail UI, airline moderator console, CSV export, `FLT-28` seat map | 12 | 1 | 21 | 4 + `/admin/providers` modal & `/bookings/flights/[id]` slot |
| [P4](P4.md) | Ali | Flight search, hold/passenger wizard, booking detail/cancel/PDF, `FLT-27` flight change | 9 | 1 | 22 | 4 (`/bookings` shared with P6, detail shared with P3) |
| [P5](P5.md) | Mohannad | Design system (`GEN-14..17`), hotel detail UI, hotel moderator rooms/grid, `BON-02`, `ITN-28` | 13 | 2 | 25 | 5 (+ `/` shared with P1, `/admin/providers` modal & shared slots) |
| [P6](P6.md) | Fares | Hotel search, multi-room availability/booking, reservation detail/reviews, `HTL-26` | 11 | 1 | 23 | 3 (+ `/bookings` & `/hotels/[id]` slots) |
| [P7](P7.md) | Abd El Hady | Stripe checkout & policy acceptance, blog SSR/ISR feed/post/tags/authors/editor, `BLG-13` | 15 | 1 | 21 | 8 |
| [P8](P8.md) | Tala | My itineraries, day/activity/budget/FX editor, DnD reorder, public explore/clone, `ITN-27` | 15 | 1 | 27 | 6 |
| **Total** | | | **104** | **11** | **190** | **46 App Router routes** |

---

## 3. Existing Gate A Codebase Inventory (Do NOT Recreate!)

All files below already exist under `frontend/` and compile cleanly:

- **Core Config & Tokens:**
  - [`frontend/next.config.ts`](../../frontend/next.config.ts) — rewrites `/api/:path*` and `/uploads/:path*` to `BACKEND_INTERNAL_URL`; sets `images.unoptimized: true`; enables `experimental.optimizePackageImports: ['@phosphor-icons/react']`.
  - [`frontend/src/app/globals.css`](../../frontend/src/app/globals.css) — Tailwind v4 `@theme inline` tokens for Light (`background #F7F4EE`, `card #FFFEFA`, `surface-subtle #EFECE3`, `primary #123C3B`, `accent #BA4B23`, `destructive #B3261E`) and Obsidian Atlas `.dark` (`background #141311`, `card #1C1A17`, `surface-subtle #26231E`, `primary #4DA89E`, `accent #E6774C` on `#141210`, dark status tokens), `--shadow-card` / `--shadow-dock` / `--shadow-lift`, semantic status tokens (`--status-confirmed*`, `--status-pending*`, `--status-danger*`), `--ease-out` / `--ease-drawer`, compositor overlay/cartographic `@keyframes`, React 19.3 `meridian-nav` view-transition fade, and mobile-native rules.
  - [`frontend/DESIGN.md`](../../frontend/DESIGN.md) — Meridian visual system (Light + Obsidian Atlas Dark WCAG 2.2 AA tokens, cookie-backed theme persistence, `@phosphor-icons/react` weights, & banned AI-slop checklist).
  - [`frontend/src/app/layout.tsx`](../../frontend/src/app/layout.tsx) — mounts variable `Fraunces` (`axes: ['opsz', 'SOFT']`, `--font-display`), `Plus_Jakarta_Sans` (`--font-sans`), `JetBrains_Mono` (`--font-mono`), dual `themeColor` `viewport` export, inline blocking `<head>` `THEME_INIT_SCRIPT` (zero FOUC, zero `cookies()` call), `<ThemeProvider>`, `<MotionProvider>` (hosting `<MotionConfig reducedMotion="user">`, `<LazyMotion features={domAnimation} strict>`, `<TooltipProvider>`, and the **only** Meridian-themed `<Toaster />` from `sonner`), `<NuqsAdapter>`, `<QueryProvider>`, `<AuthProvider>`, and `<AppShell>`; paired with branded adaptive [`frontend/src/app/icon.svg`](../../frontend/src/app/icon.svg).
  - [`frontend/src/app/loading.tsx`](../../frontend/src/app/loading.tsx) (renders `<DynamicRouteLoading />`), [`error.tsx`](../../frontend/src/app/error.tsx), [`not-found.tsx`](../../frontend/src/app/not-found.tsx). Per-route `loading.tsx` files reuse `<PageLoading variant="..." label="..." />`.
- **API, Auth, Format, & Forms (`frontend/src/lib/`):**
  - `api/schema.d.ts` — generated from `docs/api/openapi.json` (`120` paths; re-run `npm run gen:api` only if backend schema updates).
  - `api/client.ts` — exports `apiClient` (`openapi-fetch`) and `apiFetch<T>(path, init?)` (sends `credentials: 'include'`, retries once via `POST /api/auth/refresh` on `401` except credential/public auth routes like login/register/refresh/logout/reset/verify — `/api/auth/me` and `/api/auth/change-password` refresh cleanly, throws `ApiRequestError`).
  - `api/server.ts` — exports `serverApiFetch<T>(path, init?)` (forwards `await cookies()`, `cache: 'no-store'`, returns `{ ok, status, data, error }`), `publicIsrFetch<T>(path, revalidateSeconds = 60)` (cookie-free ISR helper returning `T | null`), and `publicIsrFetchAll<T>(path, revalidateSeconds = 60)` (cookie-free paginated ISR helper, up to 25 pages).
  - `api/types.ts` — exports `UserRole` (`'user' | 'moderator' | 'admin'`), `ProviderType` (`'airline' | 'hotel'`), `UserStatus`, `UserProfile`, `ApiErrorDetail`, `ApiErrorEnvelope`, `ApiRequestError`, `PageMeta`, `PagedResponse<T>`, `CountryRow`, `CityRow`, `CurrencyRow`, `AirportRow`.
  - `auth/auth-context.tsx` — exports `AuthProvider`, `useAuth()` (`{ user, isLoading, refreshUser, setUser, logout, redirectToLogin }`). Enforces `mustChangePassword` redirect to `/change-password`.
  - `auth/safe-next.ts` — exports `sanitizeNextPath(next, fallback)` and `roleHomePath(role, providerType)`.
  - `format/money.ts` — exports `currencyExponent(currency)`, `formatMoney(amountMinor, currency, locale)`, `toMinorUnits(majorAmount, currency)` (`JPY` + zero-decimal currencies = `0` decimals).
  - `format/dates.ts` — exports `formatInTimeZone(utcIso, timeZone, variant, locale)` and `formatDuration(totalMinutes)`.
  - `forms/apply-api-errors.ts` — exports `applyApiErrors(form, error)`.
  - `theme/theme-context.tsx` — exports `THEME_COOKIE_NAME` (`'meridian-theme'`), `ThemeProvider`, `useTheme()` (`{ mode, resolvedTheme, setMode }`), and `THEME_INIT_SCRIPT` (persists `meridian-theme=light|dark|system` cookie; zero `localStorage`/`sessionStorage`).
  - `utils.ts` — exports `cn(...inputs)`.
- **27 Base UI Primitives (`frontend/src/components/ui/`):**
  `accordion`, `alert`, `alert-dialog`, `avatar`, `badge`, `breadcrumb`, `button` (variants: `default`, `accent`, `destructive`, `outline`, `secondary`, `ghost`, `link`), `card` (`CardTitle` supports `as`), `checkbox`, `dialog`, `dropdown-menu` (including `DropdownMenuRadioGroup` and `DropdownMenuRadioItem`), `input`, `label`, `password-input`, `popover`, `progress`, `scroll-area`, `select`, `separator`, `sheet`, `skeleton`, `switch`, `table`, `tabs`, `textarea`, `toggle-group`, `tooltip`. All 6 Radix overlays have compositor enter/exit animations.
- **9 Kibo UI Widgets (`frontend/src/components/kibo/`):**
  - `calendar.tsx` (`KiboCalendar`) — `react-day-picker` v9 styled wrapper
  - `choicebox.tsx` (`KiboChoicebox`, `ChoiceboxItem`) — backed by Radix `RadioGroup`
  - `combobox.tsx` (`KiboCombobox`, `ComboboxOption`) — supports trigger `id` forwarding for `<Label htmlFor>`
  - `data-table.tsx` (`KiboDataTable`) — TanStack Table v8 wrapper with `EmptyState` fallback and React Compiler eslint suppression already handled
  - `dropzone.tsx` (`KiboDropzone`) — client-side JPEG/PNG + 5 MB validation
  - `image-zoom.tsx` (`KiboImageZoom`, `KiboGalleryImage`) — supports single-image zoom and multi-photo gallery lightbox (`images[]`, keyboard arrows, thumbnail strip)
  - `rating.tsx` (`KiboRating`)
  - `status.tsx` (`KiboStatus` with tones `neutral`, `confirmed`, `pending`, `danger`)
  - `tags.tsx` (`KiboTagsInput` capped at `maxTags = 5`)
- **16 Shared Components (`frontend/src/components/shared/`):**
  `AppShell` (`app-shell.tsx`), `BookingStatusBadge` (`booking-status-badge.tsx`), `ConfirmDialog` (`confirm-dialog.tsx`), `CopyButton` (`copy-button.tsx`), `DynamicRouteLoading` (`dynamic-route-loading.tsx`), `EmptyState` (`empty-state.tsx`), `FormErrorSummary` (`form-error-summary.tsx`), `MeridianBarChart` / `MeridianChartFrame` / `MeridianChartTooltip` / `MERIDIAN_CHART_PALETTE` (`meridian-chart.tsx`), `MotionProvider` (`motion-provider.tsx`), `motion-primitives.tsx` (`AnimatedMoney`, `AnimatedCountdown`, `RoutePendingIndicator`, `ViewTransitionLink`, `StaggerList`, `StaggerItem`), `PageLoading` / `resolveLoadingRoute` (`page-loading.tsx` — zero-JS Server Component skeletons for `home`, `auth`, `profile`, `search`, `detail`, `table`, `dashboard`, `editor`), `PaginationBar` (`pagination-bar.tsx`), `QueryProvider` (`query-provider.tsx`), `reference-selects.tsx` (`fetchAllPages`, `CountrySelect`, `CitySelect`, `CurrencySelect`), `SortableList` (`sortable-list.tsx`), `ThemeToggle` (`theme-toggle.tsx`).
- **Already-Built Gate A Pages & Auth Features:**
  - Routes: `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/change-password`, `/profile`
  - Feature folders: `frontend/src/features/home/{cartographic-hero,home-account-cta,quick-search-bar}.tsx`, `frontend/src/features/admin/reset-user-password-button.tsx`, `frontend/src/features/auth/{login,register,change-password,forgot-password,reset-password}-form.tsx`, `profile-panel.tsx`, `resend-verification-button.tsx`, `verify-email-actions.tsx`.

---

## 4. Strict File-Lock & Zero-Collision Directory Map

After Gate A merges to `develop`, **feature branches MUST NOT edit shared infrastructure files**:
- **Locked Read-Only Paths:** `frontend/next.config.ts`, `frontend/package.json`, `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/DESIGN.md`, `frontend/src/components/ui/**`, `frontend/src/components/kibo/**`, `frontend/src/components/shared/**`, `frontend/src/lib/**`.
- **Exception Protocol:** P1's `frontend/src/components/shared/reference-selects.tsx` (`fetchAllPages`, `CountrySelect`, `CitySelect`, `CurrencySelect`) is already built in `components/shared/`. The remaining planned pre-Gate B shared addition — P2 wiring `<NotificationBell />` into `frontend/src/components/shared/app-shell.tsx` (lines 295–299) — must be submitted as a tiny standalone `refactor/m2-...` PR reviewed and merged immediately so feature branches do not conflict.

| Lane | Allowed `src/app/` Routes | Allowed `src/features/` Folder |
|---|---|---|
| **P1** | `/` (existing), `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/change-password`, `/profile` | `src/features/auth/**`, `src/features/home/**`, `src/features/admin/reset-user-password-button.tsx`, `components/shared/reference-selects.tsx` |
| **P2** | `/notifications`, `/admin/**` | `src/features/notifications/**`, `src/features/admin/**` (excluding P1's `reset-user-password-button.tsx`), `src/features/reports/**`, `src/features/media/**` |
| **P3** | `/flights/[id]`, `/moderator/airline/**` | `src/features/flights/{airport-combobox,flight-timeline-meta,flight-detail,seat-map-picker}.tsx`, `src/features/airline-moderator/**` |
| **P4** | `/flights`, `/flights/book`, `/bookings` (host + flights tab), `/bookings/flights/[id]` | `src/features/flight-search/**`, `src/features/flight-bookings/**` |
| **P5** | `/hotels/[id]` (host shell), `/favourites`, `/moderator/hotel`, `/moderator/hotel/rooms`, `/moderator/hotel/availability` | `src/features/hotel-moderator/**`, `src/features/hotels/hotel-detail-shell.tsx`, `src/features/favourites/**`, `src/features/itineraries/export-itinerary-pdf-button.tsx` |
| **P6** | `/hotels`, `/bookings/hotels/[id]`, `/moderator/hotel/reservations` | `src/features/hotel-search/**`, `src/features/hotel-bookings/**` |
| **P7** | `/checkout/[type]/[bookingId]`, `/blog/**`, `/tags/[tag]`, `/authors/[id]` | `src/features/payments/**`, `src/features/blog/**` |
| **P8** | `/itineraries`, `/itineraries/new`, `/itineraries/[id]`, `/itineraries/[id]/edit`, `/itineraries/explore`, `/itineraries/public/[id]` | `src/features/itineraries/**` (excluding P5's `export-itinerary-pdf-button.tsx`) |

---

## 5. Exact Cross-Lane Integration Contracts & Parallel Stubbing Rule

### Parallel Stubbing Rule (NEVER Block Your PR)
When your route mounts a partner component (`BookingCheckoutPanel`, `SeatMapPicker`, `FavouriteToggle`, `HotelBookingsTab`, `ReportContentButton`, `NotificationBell`, `CreateAirlineDialog`, `CreateHotelDialog`, `ResetUserPasswordButton`, `ExportItineraryPdfButton`, `AirportCombobox`, etc.) whose PR is not merged yet:
1. Build and verify your full page/flow cleanly with a small placeholder card or fallback (`{/* TODO(P<x>): replace with <Component /> once merged */}`, e.g. using a native link to `/checkout/...` or fallback `KiboCombobox`).
2. **Never copy-paste or implement a duplicate version** of a partner's component inside your feature folder.
3. Once the partner PR merges, replace the placeholder with a direct import using the exact signature below.

### Locked Inter-Lane Component Signatures

| Producer -> Consumer | Exact File Path & Exported Symbols | Contract |
|---|---|---|
| **P1 -> P2** (`ACC-07a`) | `frontend/src/features/admin/reset-user-password-button.tsx`: `ResetUserPasswordButton` | `{ userId: string; userName: string; onReset?: (temporaryPassword: string) => void; disabled?: boolean; className?: string }` |
| **P1 -> P3/P5/P6/P8** (`GEN-12`) | `frontend/src/components/shared/reference-selects.tsx`: `fetchAllPages`, `CountrySelect`, `CitySelect`, `CurrencySelect` | `fetchAllPages<T>(path: string, maxPages?: number) => Promise<T[]>` loops `page=1..meta.totalPages`; selects wrap `KiboCombobox`; `CitySelect` accepts optional `countryCode?: string` (filters client-side because `GET /api/reference/cities` accepts only `page`) |
| **P2 -> Everyone** (`GEN-01`, `GEN-08`, `GEN-09`) | `frontend/src/features/notifications/notification-bell.tsx`: `NotificationBell`<br>`frontend/src/features/reports/report-content-button.tsx`: `ReportContentButton`<br>`frontend/src/features/media/image-upload-field.tsx`: `ImageUploadField` | `NotificationBell()` (header bell);<br>`ReportContentButton({ targetType, targetId, label?, size? })` (`'post' \| 'comment' \| 'review' \| 'itinerary'`);<br>`ImageUploadField({ uploadUrl, maxFiles, existingCount, onUploaded, label? })` (wraps `KiboDropzone`, sends `FormData('file')`) |
| **P3 -> P2** (`FLT-01`) | `frontend/src/features/airline-moderator/create-airline-dialog.tsx`: `CreateAirlineDialog` | `{ onCreated?: () => void }` — calls `POST /api/airlines`, mounted on `/admin/providers` |
| **P5 -> P2** (`HTL-01`) | `frontend/src/features/hotel-moderator/create-hotel-dialog.tsx`: `CreateHotelDialog` | `{ onCreated?: () => void }` — calls `POST /api/hotels`, mounted on `/admin/providers` |
| **P3 -> P4** (`FLT-02`, `GEN-06`, `FLT-28`) | `frontend/src/features/flights/airport-combobox.tsx`: `AirportCombobox`<br>`frontend/src/features/flights/flight-timeline-meta.tsx`: `FlightTimelineMeta`<br>`frontend/src/features/flights/seat-map-picker.tsx`: `SeatMapPicker` | `AirportCombobox({ value?, onChange, placeholder?, ariaLabel?, disabled? })`;<br>`FlightTimelineMeta({ departureAirportId, arrivalAirportId, departureUtc, arrivalUtc, departureTimeZone, arrivalTimeZone, durationMin })`;<br>`SeatMapPicker({ bookingId, segments, passengers, onAssigned })` (mounted on `/bookings/flights/[id]`) |
| **P6 -> P4** (`HTL-20`) | `frontend/src/features/hotel-bookings/hotel-bookings-tab.tsx`: `HotelBookingsTab` | `HotelBookingsTab()` — mounted inside P4's `/bookings` Hotels tab |
| **P6 -> P5** (`HTL-15`, `HTL-16`, `HTL-18`, `HTL-24`, `HTL-26`) | `frontend/src/features/hotel-bookings/available-rooms-booking-panel.tsx`: `AvailableRoomsBookingPanel`<br>`frontend/src/features/hotel-bookings/hotel-reviews-section.tsx`: `HotelReviewsSection` | `AvailableRoomsBookingPanel({ hotelId, hotelName, isActive, initialCheckIn?, initialCheckOut?, initialGuests?, initialRooms? })`;<br>`HotelReviewsSection({ hotelId, initialRatingAvg, initialRatingCount })` |
| **P7 -> P4 & P6** (`PAY-01..03`) | `frontend/src/features/payments/booking-checkout-panel.tsx`: `BookingCheckoutPanel`<br>`frontend/src/features/payments/stripe-client.ts`: `getStripePromise` | `BookingCheckoutPanel({ bookingType: 'flight' \| 'hotel'; bookingId: string })`;<br>`getStripePromise()` singleton `loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '')` reused by P4 `FLT-27` drawer |
| **P5 -> P8** (plus P5's own `/hotels/[id]`) (`BON-02`, `ITN-28`) | `frontend/src/features/favourites/favourite-toggle.tsx`: `FavouriteToggle`<br>`frontend/src/features/itineraries/export-itinerary-pdf-button.tsx`: `ExportItineraryPdfButton` | `FavouriteToggle({ targetType: 'hotel' \| 'itinerary'; targetId: string; initialFavouriteId?: string \| null })`;<br>`ExportItineraryPdfButton({ itineraryId: string; displayCurrency?: string })` |

---

## 6. Universal Technical Traps (Read Before Coding Any Feature)

1. **Moderator role check is NOT `'airline_moderator'` / `'hotel_moderator'`!**
   (`routes.csv` uses `moderator(airline)` / `moderator(hotel)` labels; the wire `user.role` in `GET /api/auth/me` is always `'user' | 'moderator' | 'admin'`.) Distinguish moderator type using `user.providerType`:
   - Airline moderator: `user.role === 'moderator' && user.providerType === 'airline'` (`user.providerId` = airline ID).
   - Hotel moderator: `user.role === 'moderator' && user.providerType === 'hotel'` (`user.providerId` = hotel ID).
   - Traveler-only (`@Roles('user')`) endpoints: `DELETE /api/users/me`, `/api/flight-bookings*`, `/api/hotel-bookings*`, hotel review create/edit/delete, and `/api/favourites*` require `user.role === 'user'`. By contrast, blog posts/comments/likes, `POST /api/reports`, and `/api/itineraries*` allow any authenticated role (with ownership checks).
2. **`AppValidationPipe` rejects unknown JSON body fields (`400 VALIDATION_FAILED`)!**
   Backend enables `forbidNonWhitelisted: true` on all JSON request bodies (`POST`/`PATCH`/`PUT`). Always strip client-only helper keys before calling `apiFetch` and verify exact fields against `frontend/src/lib/api/schema.d.ts`.
3. **Every list endpoint uses fixed `PAGE_SIZE = 10` (never send `?limit=...` expecting >10 rows)!**
   `PageQueryDto` drops `limit`; dropdown sources (`/api/airports`, `/api/reference/countries`, `/api/reference/cities`, `/api/reference/currencies`, `/api/admin/providers`) MUST loop `page=1..meta.totalPages` cleanly (e.g. via P1's `fetchAllPages`). Note `GET /api/reference/cities` accepts ONLY `page` (no `?countryCode=` query param — `CitySelect` filters by `countryCode` client-side).
4. **Next.js 16 async request APIs & ISR rules:**
   - Page & layout `params` and `searchParams` are `Promise<...>` — always `await params` / `await searchParams`.
   - Public ISR routes (`/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`) MUST `export const revalidate = 60;` and fetch ONLY with `publicIsrFetch()` — **never** import/call `serverApiFetch()`, `cookies()`, or `headers()` inside ISR Server Components.
5. **ESLint 9 / React 19 Compiler strictness (`npm run lint`):**
   - `react-hooks/set-state-in-effect`: Do NOT call a `useCallback` that sets state inside `useEffect`. Use `@tanstack/react-query` (`useQuery`) for client data fetching, or an inline `fetch` / `apiFetch` promise chain with `let active = true` cleanup (matching `auth-context.tsx`).
   - `react-hooks/incompatible-library`: Always use `KiboDataTable` (`@/components/kibo/data-table`) for TanStack tables instead of writing new `useReactTable` calls without memoization handling.
6. **File Uploads always use Multer field name `'file'`, and image URLs must normalize to `/uploads/...`:**
   - Send ONE file per request: `const fd = new FormData(); fd.append('file', file);` (never append `'images'` or set manual `Content-Type` headers — `apiFetch` handles `FormData` automatically).
   - Returned `url` may include `http://localhost:3000/uploads/...` or a Render origin; convert with `new URL(u, 'https://x.local').pathname` (or strip origin before `/uploads/`) so `<Image>` and `KiboImageZoom` load through the same-origin `/uploads/...` rewrite.
   - Note delete param differences: Airline logo uses `DELETE /api/airlines/:id/logo`; Hotels & Activities use `StoredMedia._id` (`DELETE .../:id/images/:imageId`); Blog posts return both `url` and `imageId` from `POST /api/posts/:id/images` and `DELETE /api/posts/:id/images/:imageId` accepts `encodeURIComponent(url)`, `imageId`, or `Media._id`.
7. **Money (`PAY-04`) and Timezones (`GEN-06`):**
   - Never divide/multiply minor units by hardcoded `100`; always use `formatMoney(amountMinor, currency)` and `toMinorUnits(major, currency)` (`JPY` uses `0` decimal digits).
   - Never display raw UTC ISO flight timestamps to users; check the exact timezone field name per endpoint (`GET /api/flights/search` returns `timeZone` + `arrivalTimeZone`; `GET /api/flights/:id` returns `departureAirport.timeZone` + `arrivalAirport.timeZone`; `GET /api/flight-bookings` list returns `timeZone`; `GET /api/flight-bookings/:id` segments return `departureTimeZone` + `arrivalTimeZone`) and pass into `formatInTimeZone(...)`.
8. **Destructive & cancellation UX (`GEN-03`):**
   Every delete, suspend, deactivate, hide, and booking/flight cancel button **must** open `<ConfirmDialog />`. For flight/hotel booking cancel and flight cancel (`FLT-06`, `FLT-26`, `HTL-21`), call `{ confirm: false }` first to preview refund/impact, then `{ confirm: true }` on dialog confirmation.
9. **Inline error mapping (`GEN-02`), loading skeletons, & domain recovery:**
   Pass caught errors through `applyApiErrors(form, err)` from `@/lib/forms/apply-api-errors`, paired with `<FormErrorSummary />` (`@/components/shared/form-error-summary`) on multi-field forms (>= 2 errors). Add a `loading.tsx` using `<PageLoading variant="..." label="..." />` (`@/components/shared/page-loading`) per route. Explicitly handle `401 AUTH_REQUIRED` (`redirectToLogin()`), `403 EMAIL_NOT_VERIFIED` (show `<ResendVerificationButton />`), `409 HOLD_EXPIRED` / `ROOM_UNAVAILABLE` / `INSUFFICIENT_SEATS` / `VERSION_CONFLICT` / `CAPACITY_BELOW_BOOKED` cleanly.
10. **Exact ID field names per resource (note `schema.d.ts` only types request bodies/queries — most responses in `openapi.json` emit `content?: never`):**
    - `id` (not `_id`): `GET /api/auth/me`, `GET /api/users/me`, `GET /api/admin/providers`, `GET /api/airlines/:id`, `GET /api/flights` (operator), `GET /api/flights/:id` (& `cabins[].id`), `GET /api/flights/:id/bookings`, `GET /api/hotels/search`, `GET /api/hotels/:id` (& `availableRooms[].id`), `GET /api/hotels/:id/rooms/available`, `POST/PATCH /api/hotels/:id/rooms`, `GET/POST /api/hotel-bookings`, `GET /api/hotel-bookings/:id`, `GET /api/hotels/:id/reservations`, `GET /api/hotels/:id/reviews`, `GET/POST /api/favourites`, `GET /api/posts`, `GET /api/authors/:id` (incl. `publicItineraries`), `GET /api/payments/:id`, `GET /api/refunds/:id`.
    - `_id`: `GET /api/airports` (`_id` = 3-letter IATA), `GET /api/reference/countries`, `GET /api/reference/cities`, `GET /api/admin/accounts`, `GET /api/admin/bookings`, `GET /api/admin/reports`, `GET /api/admin/audit-logs`, `PATCH /api/admin/providers/:type/:id/deactivate|reactivate` (`ProviderStatusView._id` — differs from `GET /api/admin/providers` which uses `id`!), `GET /api/notifications`, `GET /api/itineraries` & `/public/search` & `/:id` & `/public/:id` (and embedded `days/activities/budgets/transportCosts[]._id`), and `StoredMedia._id`.
    - Domain-specific: `flightId` / `cabinId` (`GET /api/flights/search`), `bookingId` (`POST /api/flight-bookings/hold`, `GET /api/flight-bookings`, `GET /api/flight-bookings/:id`, `POST /api/flight-bookings/:id/cancel`, `PATCH /api/flight-bookings/:id/change-flight`), `roomId` (`GET /api/hotels/:id/availability`). Check the verified §4 contracts in `P<n>.md` before indexing `.id` vs `._id`.
11. **Zero token storage (`ACC-19`) & Single Toaster:**
    Never use `localStorage` or `sessionStorage` anywhere (not for auth/tokens/user data, and not even for theme preferences — theme state persists via the `meridian-theme` cookie in `ThemeProvider`; `tests/auth.spec.ts` & `tests/theme-a11y.spec.ts` assert `localStorage.length === 0`), and never render a second `<Toaster />` (`MotionProvider` mounts the single root `<Toaster />`).
12. **Design discipline (`DESIGN.md`), Icons, Dark Mode & Motion:**
    - Use semantic Tailwind tokens (`bg-background`, `bg-card`, `bg-surface-subtle`, `bg-primary`, `bg-accent`, `border-border`, `text-muted-foreground`) — **zero hardcoded hex colors** in feature files, zero gradient blobs, zero nested card-in-card clutter.
    - **Icons (`@phosphor-icons/react`):** `lucide-react` is uninstalled — always use `@phosphor-icons/react` (`*Icon` exports; `regular` for UI controls, `duotone` for hero/empty/accent moments, `fill` for active/selected states). **Server Components MUST import from `@phosphor-icons/react/dist/ssr`**; Client Components import from `@phosphor-icons/react`.
    - **Obsidian Atlas Dark Mode:** Every route must pass WCAG 2.2 AA in both Light and `.dark`. For P2 Recharts charts use CSS variables (`var(--primary)`, `var(--accent)`, etc.); for P7/P4 Stripe `<Elements>` read `useTheme().resolvedTheme` from `@/lib/theme/theme-context` and pass `appearance: { theme: resolvedTheme === 'dark' ? 'night' : 'stripe' }`.
    - **Motion:** Use `m` from `motion/react` (never full `motion` — root uses `<LazyMotion features={domAnimation} strict>`) and reuse `AnimatedMoney` / `AnimatedCountdown` / `StaggerList` / `ViewTransitionLink` from `@/components/shared/motion-primitives`.

---

## 7. Schedule, Cut Ladder, Bonus Unlock Order & Mandatory Verification

| Gate / Cutoff | Deadline | Rule |
|---|---|---|
| **Gate A** | Mon 07/12 22:00 | P1+P5 scaffold (`frontend/`) merged; P2 merges overlays (`ImageUploadField`, `NotificationBell`, `ReportContentButton`); P7 merges `BookingCheckoutPanel` |
| **Gate B** | Tue 08/12 18:00 | `npx playwright test tests/gate-b.spec.ts` green on `develop` (P1 + P3 + P4 + P6 + P7 vertical slices), summary pasted in Gate B issue |
| **Mandatory Cut-off** | Thu 10/12 12:00 | All 104 mandatory UI routes merged; apply §5 Cut Ladder below if behind |
| **Bonus Cut-off / RC** | Thu 10/12 18:00 / 22:00 | Verified bonuses + cloud rehearsal (`Vercel + Render`) + `v2.0-rc` |
| **Submission** | Fri 11/12 | Fixes only; `develop -> main` merge commit (never rebase) |

**Mandatory Cut Ladder (only at Thu 10/12 12:00 if behind):**
1. Non-essential `GEN-14..17` polish extras (P5)
2. Hotel reviews UI extras `HTL-23/24` (P6)
3. Embedded itinerary hotel/flight search drawers `ITN-25/26` (P8)
4. Secondary blog pages (`/tags/[tag]`, `/authors/[id]`, draft edit extras) (P7)

**Bonus Unlock Order (ONLY after your own mandatory routes pass `typecheck`, `lint`, `build`, responsive 390/768/1280px, and Playwright):**
`BLG-13` (P7) -> `HTL-26` (P6) -> `BON-02` (P5) -> `ITN-28` (P5) -> `BON-01` (P2) -> `ACC-07` (P1) -> `ACC-02` (P1) -> `GEN-01-B` (P2) -> `ITN-27` (P8) -> `FLT-27` (P4) -> `FLT-28` (P3).

**Every PR Verification Checklist (`frontend/`):**
1. `npm run typecheck && npm run lint && npm test && npm run build` all exit `0`.
2. Verify desktop (`1280px`), tablet (`768px`), and mobile (`390px`) with zero horizontal overflow (`overflow-x`).
3. Create your own personal branch off latest `develop` (`git checkout develop && git pull origin develop && git checkout -b feature/M2-<ID>-<description>`), make daily commits Mon–Fri, never commit directly to `develop` or `main`, include `feat(m2/<REQ-ID>): ...` and `[M2][P<n>] <REQ-ID>` in PR title/checklist, and append [`AI_PROMPTS.txt`](../../AI_PROMPTS.txt) per §11.1 with zero secrets.
4. Sync with `develop`, verify again cleanly, and open your PR targeting `develop` (Sayed reviews all PRs; Mohannad `P5` reviews Sayed's PRs).
