# UI/UX Audit — Consolidated Summary (2026-12-11)

Phase 0 of the frontend polish effort. The audit was read-only: six parallel auditors (DeepSeek V4.1 Flash, run through O-Chamber), one per lane. Each applied the project frontend contracts and the design skills listed below. The orchestrator spot-checked the P1 findings against the source, and they hold up. Some line numbers are off by ±2, and one count was overstated: 22 files import `motion`, not "20+ icons".

| Lane | Report | P0 | P1 | P2 | P3 | Total |
|---|---|---|---|---|---|---|
| 01 Foundation & design system | [01-foundation.md](01-foundation.md) | 0 | 4 | 17 | 13 | 34 |
| 02 Discovery, search & auth | [02-discovery.md](02-discovery.md) | 0 | 4 | 13 | 15 | 32 |
| 03 Bookings, checkout & payments | [03-bookings.md](03-bookings.md) | 0 | 3 | 14 | 14 | 31 |
| 04 Itineraries | [04-itineraries.md](04-itineraries.md) | 0 | 6 | 12 | 15 | 33 |
| 05 Blog, social & notifications | [05-content.md](05-content.md) | 0 | 2 | 12 | 16 | 30 |
| 06 Moderator & admin | [06-backoffice.md](06-backoffice.md) | 0 | 2 | 20 | 10 | 32 |
| **Total** | | **0** | **21** | **88** | **83** | **192** |

Skills used as audit lenses: `impeccable`, `ui-review`, `token-mapping`, `accessibility`, `break-ui`, `fix-layout-shift`, `emil-design-eng`, `composition-patterns`, `find-animation-opportunities`, `improve-animations`, `choreograph`, `gestures`, `interrupt-ui`, `mobile-native`, `ask-sonner`, `remove-animations`, `project-frontend-contracts`.

**Limitation:** this pass read the code only. Nothing was rendered, and contrast and responsiveness were judged from class names. The visual pass (Playwright at 390, 768 and 1280 px with axe) happens in Phase 3.

---

## 1. Cross-cutting root causes

Most of the 192 findings come from eight systemic gaps. Fixing a gap once, in the foundation, clears many findings across the lanes.

| # | Root cause | Evidence (finding IDs) | Fix location |
|---|---|---|---|
| R1 | **No scale layer.** No type, line-height, radius, elevation, spacing or micro-text scale in `@theme`, so every lane hand-rolls `text-[0.6875rem]`, `leading-[1.06]` and its own radii and shadows | F-06/07/08, D-03, A-(density), C-(micro text) | `globals.css` + DESIGN.md |
| R2 | **Motion system not as specified.** No `LazyMotion`/`m` (contract §2). Animated icons carry raw hex and non-brand palettes. A pink "Instagram" burst on likes. One editorial motion budget is applied to operator surfaces as well | F-01, F-02, F-04, F-19, A-(motion) | `motion-provider`, `components/icons/*` |
| R3 | **Mutations aren't optimistic, and focus is lost.** Buttons get disabled while a request runs, so focus drops to `<body>`. One global `busy` flag. Double toasts on conflicts | I-01/02/03/05, C-03, B-13 | shared mutation pattern + `sortable-list` |
| R4 | **Missing shared primitives.** `FormField`, `PageHeader`, `ErrorState`, `TimezoneTime`, `DateRangeField`, a single search form, a responsive table, `Kbd`, skeleton presets | F (missing list), D-12/13, A-03, C-(story card) | `components/shared` |
| R5 | **Status tokens are incomplete.** Three tokens for five booking statuses, so Expired and Cancelled show the same red. Three different status renderings in admin | B-(status), A-03 | `globals.css` + `BookingStatusBadge` |
| R6 | **Strict bans already broken.** All-caps eyebrows above `h1`s, `border-l-2` reply stripes | D-01/02, B-07/08 | DESIGN.md wording + features |
| R7 | **Third-party surfaces unthemed.** Stripe `PaymentElement` uses the stock `stripe`/`night` theme | B-02 | `stripe-payment-form`, `flight-change-drawer` |
| R8 | **Currency literals.** `'USD'` is hardcoded instead of `PLATFORM_CURRENCY` | D-06/17, A-14, B-(money) | features (mechanical) |

## 2. All P1 findings (ranked by user impact)

| ID | Lane | Issue | File |
|---|---|---|---|
| B-01 | Bookings | Paid booking says "This booking does not require a payment", which reads as unpaid | `features/payments/booking-checkout-panel.tsx:320` |
| D-04 | Search | "Edit search" after zero results wipes the search criteria | `features/flight-search/flight-results.tsx:125` |
| C-01 | Blog | Editor has no autosave and no unsaved-changes guard; up to 20k characters can be lost | `features/blog/post-composer.tsx` |
| C-02 | Notifications | "Inbox is empty" flashes on every page or filter change | `features/notifications/notifications-inbox.tsx:96` |
| I-01 | Itineraries | One global `busy` flag freezes the whole editor on any mutation | `features/itineraries/components/itinerary-editor.tsx:82` |
| I-02 | Itineraries | Drag reorder snaps back, then jumps (not optimistic) | `itinerary-editor.tsx:160` |
| I-04 | Itineraries | The editor's day card hides linked bookings, so the product's core differentiator is invisible | `editor-day-card.tsx:287` |
| I-05 | Itineraries | A version conflict fires two toasts plus a generic error | `itinerary-editor.tsx:307` |
| I-03 | a11y | Move up/down disables the focused button, so keyboard focus is lost | `components/shared/sortable-list.tsx:108` |
| I-06 | a11y | Category Select lacks `aria-invalid`/`aria-describedby` | `editor-day-card.tsx:435` |
| B-03 | a11y | Hold countdown inside `aria-live` re-announces every second | `hold-countdown-banner.tsx:59` |
| F-03 | a11y | Carousel captures arrow keys from every descendant | `components/ui/carousel.tsx:81,132` |
| D-03 | a11y | "Nonstop" label is about 10.4 px at about 4.2:1 contrast | `features/flights/flight-timeline-meta.tsx:100` |
| B-02 | Trust | Stripe form doesn't match Meridian | `features/payments/stripe-payment-form.tsx:62` |
| A-01 | Admin | Every admin and moderator table is unsortable | `components/kibo/data-table.tsx:34` |
| A-02 | Admin | Analytics axis labels collide | `components/shared/meridian-chart.tsx:342` |
| F-01 | Motion | No `LazyMotion`, which breaks contract §2 and adds bundle weight | `components/shared/motion-provider.tsx:4` |
| F-02 | Tokens | About 40 raw hex values and 5 off-brand palettes in the icon set | `components/icons/*` |
| F-04 | Slop | Pink like-burst borrowed from Instagram | `components/icons/heart-icon.tsx:324` |
| D-01/02 | Slop | Banned eyebrow kickers on `/flights` and `/flights/book` | `app/flights/page.tsx:71`, `app/flights/book/page.tsx:81` |

## 3. DESIGN.md: redesign directions

Points the auditors agree on:

- **Keep:** the deep-pine primary, a single warm accent used to carry meaning, the rule that mono is only for coordinates, references and money, the contrast table, the motion curves, and the idea of a ban list.
- **Weak:**
  1. The ban list is negative-only. It says what not to build and gives no worked example of the right version.
  2. The identity is spent on the marketing page, while the graded surfaces (holds, statuses, itinerary, back-office) get none of it.
  3. Serif display plus warm off-white plus terracotta is now a common default look.
  4. There is no scale layer.
  5. Token names have drifted from the code (`--status-danger` and others are undocumented).

| Option | Idea | Fits PRODUCT.md because | Migration cost |
|---|---|---|---|
| **A. Meridian v2: "Atlas Instrument"** (recommended) | Keep pine and terracotta and the mono rule. Swap the decoration for the map's *grammar*: hairline grid as structure, route lines as the motif, tabular figures as display type. Colour carries state. Fraunces is kept for **Read** surfaces only (blog, public itineraries). | The differentiator is exact domain state plus one connected workspace, and this direction makes state and time the visual hero | Medium: tokens and scales, PageHeader, status set; features mostly inherit it |
| B. Departure board / wayfinding | Signage type, strong numerals, high-contrast status blocks, accent used only for *state changes* (hold expiring, price changed) | Holds, availability and five statuses are time-and-state problems | Medium-high: new type family, heavier restyle |
| C. Blueprint / technical drawing | Monochrome structural linework, mono for real annotations, one accent action per screen | Cheapest continuity with a doc already written like a spec | Low-medium, but colder; weaker for blog |

**Required whichever option is picked** (from every lane):
1. **Surface modes:** *Persuade* (home), *Read* (blog, public itineraries), *Operate* (search, booking, editor, admin/moderator). Each mode has its own motion and density budget, and Operate gets no entrance or count-up animations.
2. **Scales:** type with a display `clamp`, line-height, spacing, radius, elevation, a micro-text floor of 12 px, and a prose measure token.
3. **Full status token set:** pending, confirmed, completed, expired, cancelled and refund.
4. **Positive spec:** one worked example per core surface (search results, booking detail with a status stepper, itinerary day pane, moderator grid, story card, notification feed item).
5. **Rules:** a `PLATFORM_CURRENCY` rule, a payment-surface rule (Stripe `appearance.variables` mapped to tokens), and the single-edge-stripe ban covering any width.
6. **Itinerary workspace:** a day-scoped pane holding activities, budget and linked bookings, with a persistent route map.

## 4. Proposed next phases

1. **Phase 1, foundation (orchestrator, one dedicated shared-files PR):**
   - Rewrite DESIGN.md for the chosen option.
   - Add tokens and scales, the full status set, `LazyMotion`, and the icon cleanup.
   - Add the new shared primitives (`PageHeader`, `FormField`, `ErrorState`, `TimezoneTime`, responsive `DataTable` with sorting), a Stripe appearance mapping, and the carousel fix.
2. **Phase 2, lane fixes (workers in separate worktrees, no shared-file edits):** the P1s first, then P2s, one PR per lane.
3. **Phase 3, verification:** `typecheck`, `lint`, `build`, Vitest, and Playwright with axe at 390, 768 and 1280 px, plus a visual `ui-review` pass.
