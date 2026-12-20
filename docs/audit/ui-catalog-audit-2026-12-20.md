# Frontend catalog audit v2 — Animate UI × Kibo UI (components, blocks, patterns)

Date: 2026-12-20 (supersedes the first-pass version of this file)
Status: audit + recommendations only. No catalog item has been installed or implemented from this report.
Scope: all 50 `page.tsx` routes under `frontend/src/app`, the shared shell/primitives, and cross-cutting scenarios (loading, empty, error, pending, upload/crop, auth, keyboard, motion).

Method and evidence base:

- Catalog indexes saved from the four URLs: Animate UI primitives (76 doc links: 48 Animate UI own + 28 Base UI wrappers), Kibo UI components registry (41 entries incl. full source and dependency lists), Kibo UI blocks (28 slugs), Kibo UI patterns (~1101 demo slugs across 53 primitive categories).
- Animate UI page bodies inspected: `auto-height`, `scroll-fade`, `pinned-list`; Kibo registry source inspected for every component flagged as a candidate or as already ported.
- Repo ground truth: `frontend/DESIGN.md`, `frontend/src/components/README.md`, `frontend/package.json`, installed package versions, `node_modules/framer-motion` + `motion-utils` source, all 50 routes and their feature modules.
- Caveats: static-source audit, no browser run this pass. Pattern demos assessed at category level. Animate UI Radix/React Aria wrapper docs were not fetched individually — the Base UI wrappers and the Auto Height page document the shared wrapper model.

---

## 1. Verdict

| Tier | Items | Why |
| --- | --- | --- |
| **Do — local, zero new packages** | (1) `/help` collapsible sections using installed `radix-ui` `Accordion`/`Collapsible` + Animate UI Auto Height recipe with `m.*`; (2) tag suggestions in the blog composer using the existing `/api/tags` endpoint (Kibo `Tags` pattern, but multi-tag with local `KiboTagsInput`); (3) optional local `Spinner` + `toast.promise` only for long-running actions (exports, bulk suspend, payment retry); (4) tiny shared `Kbd` for shortcut hints | Verified gaps in the code, no dependency changes, fits DESIGN.md timings/tokens |
| **Maybe — product decision first** | Dismissible `banner` for unverified-email reminder; `avatar-stack` only if multi-author surfaces appear; author hover-card preview; Kibo `editor` / `gantt` only with backend + data-model work | New surface, data model, or content type — not a UI swap |
| **Skip / reject** | Installing `@animate-ui/react` wholesale or swapping local primitives; Animate UI text/particles/cursor/tilt/liquid/ripple effects; Kibo `dialog-stack`, `image-zoom` (upstream), `image-crop`, `editor`, `gantt`, `kanban`, `list`, `tree`, `tags` (drop-in), `calendar`/`mini-calendar`, `credit-card`, `comparison`, `contribution-graph`, `color-picker`, `cursor`, `deck`, `sandbox`, `code-block`, `snippet`, `marquee`, `ticker`, `reel`, `stories`, `video-player`, `pill`, `spinner` (source), `relative-time`, `qr-code`, `theme-switcher`, `table`, `typography`; all 28 Kibo blocks | A11y regressions (source-level), banned/decorative motion, uninstalled dependencies, duplicate of a richer local implementation, or marketing-only blocks for a product app |

**Bottom line:** these catalogs are an idea index for Itinera, not a dependency list. Nine Kibo components are already locally re-implemented with project conventions, several richer than upstream. The only structural page change the catalogs justify is `/help`; the only new functional addition is tag suggestions in the blog composer via an API that already exists. The rest of the catalog material duplicates what is installed or pulls in motion/DOM patterns DESIGN.md prohibits.

---

## 2. Corrections and refinements from the first pass

The deeper pass corrected four things (carried into this v2 and the route matrix below):

1. **`Breadcrumb` is used in 5 files**, not only the airline moderator pages: `flights/flight-detail.tsx`, `hotels/hotel-detail-shell.tsx`, and the three `/moderator/airline*` pages (`src/app/moderator/airline/page.tsx`, `.../flights/page.tsx`, `.../flights/[id]/bookings/page.tsx`).
2. **`/help` has 8 sections in 3 groups** (Booking 3, Planning 3, Roles 2), not ~20. `src/app/help/help-content.tsx` is 175 lines; sections are currently always-expanded `<article>` cards; no `Accordion`, `Collapsible`, or `<details>` is used anywhere in `src`.
3. **Pending feedback is not absent — it is text-only.** Submit buttons already change label (`'Signing in.'`, `'Saving.'` in `login-form.tsx:168`, `profile-panel.tsx:277`, `post-composer.tsx:431`) and disable; `isSubmitting` appears in 25 feature files and `isPending` in 44; `aria-busy` appears 10 times; there are 82 `role="status" | role="alert" | aria-live` occurrences. A spinner is optional polish for slow operations, not a missing capability.
4. **A real replace/add candidate exists in the blog composer:** `/api/tags` ("list tags used by published posts, most used first", `src/lib/api/schema.d.ts:1212-1219`) is already fetched by `/blog` (`src/app/blog/page.tsx:28`) and `/tags/[tag]`, but the composer's tag field is free-form chips with no suggestions. Kibo's `Tags` uses the right pattern (Popover + `cmdk` Command) but its source is **single-value** (`value?: string`, `setValue?: (value: string) => void`) with `div onClick` remove controls, so it cannot drop in for a multi-tag field.

---

## 3. Hard blockers against wholesale adoption

1. **`@animate-ui/react` is not installed and conflicts with `LazyMotion strict`.**
   - `motion-provider.tsx:21`: `<LazyMotion features={() => import('./motion-features').then(...)} strict>`; `motion-features.ts` exports `domMax`.
   - Installed `framer-motion@15.0.2` (`framer-motion/dist/es/motion/index.mjs:172-187`) throws when a `motion.*` component renders under strict `LazyMotion`. `invariant` is active in dev/test only (`motion-utils/dist/es/errors.mjs`: `process.env.NODE_ENV !== "production"`), so production builds don't throw — but the bundle penalty stays: `motion.*` calls `preloadedFeatures && loadFeatures(preloadedFeatures)` eagerly (`motion/index.mjs:32-33`), bypassing the async `domMax` load and duplicating features per importing chunk.
   - The Animate UI Auto Height doc's demo imports `motion` from `motion/react` (`animate-ui-auto-height.md:12`) and uses `duration: 0.4` with `filter: blur(4px)`; DESIGN.md budgets are tighter (hover/press 150 ms, popovers 190/140 ms, sheets 250 ms, UI max 400 ms).
   - Project-local skill `.opencode/skills/animate-ui/SKILL.md` expects `@animate-ui/react` ^2.0.0 with `motion` ^14.0.0, while the repo runs `motion` 15.0.2 — adding it risks a peer mismatch/downgrade.
   - `src` has zero `motion.*` component usages; every import is `m.*` or hooks. 22 icon files even run nested `<LazyMotion features={domMin} strict>`. Keep strict; port recipes.
2. **Dependency cost of Kibo registry items not already installed** (verified in `node_modules`): `editor` needs `lowlight`, `fuse.js`, `tippy.js`, `@tiptap/extension-{code-block-lowlight,subscript,superscript,table,text-style,typography}`, `@tiptap/suggestion` (core `@tiptap/react`, `pm`, `starter-kit` are installed but unused; `@floating-ui/dom` is present transitively); `gantt` needs `@dnd-kit/modifiers`, `@uidotdev/usehooks`, `jotai`, `lodash.throttle`; `tree` needs `motion` (present); `kanban` needs `tunnel-rat`; `list` needs `@dnd-kit/modifiers`; `image-zoom` needs `react-medium-image-zoom`; `image-crop` needs `react-image-crop`; `code-block` needs `shiki`; `qrcode` needs `culori`/`qrcode`; `color-picker` needs `color`; `credit-card` needs `react-svg-credit-card-payment-icons`; `marquee` needs `react-fast-marquee`; `video-player` needs `media-chrome`; `sandbox` needs `@codesandbox/sandpack-react`. (`@radix-ui/react-use-controllable-state`, `date-fns`, `cmdk`, `radix-ui`, `motion`, `@dnd-kit/*` core are present.)
3. **DESIGN.md §5–§6:** looping marquee/ticker motion, gradient text, glass blobs, purple SaaS gradients, card-in-card, eyebrow pills, emoji icons are banned; motion must be `m.*` under root `LazyMotion`, reduced-motion aware, fine-pointer hover-gated, and within the duration budget. Most catalog demos violate at least one.
4. **No backend/schema changes in scope:** rules out pinning (`pinned-list`), board statuses (`kanban`), rich-text storage (`editor`), contribution history (`contribution-graph`), collaboration presence (`cursor`), multi-author (`avatar-stack`), OTP codes (`input-otp`), stored cards (`credit-card`).

---

## 4. Cross-cutting scenario audit

| Scenario | What exists (evidence) | Catalog item | Verdict |
| --- | --- | --- | --- |
| Route loading | 46 `loading.tsx` files + root `loading.tsx`; 50 `page.tsx` total; `PageLoading` + `Skeleton` components | Kibo pattern `skeleton` (30) | **Covered.** 17 pages without their own `loading.tsx` inherit root/segment boundaries; no catalog install. |
| Route errors | 39 `error.tsx` files + root `error.tsx`/`not-found.tsx` | Kibo `empty`/`alert` patterns | **Covered.** 24 pages without their own boundary inherit root; pages with data fetches mostly define their own (e.g. admin/*). |
| Empty states | `shared/empty-state.tsx` used in 30 files | Kibo pattern `empty` (22) | **Keep local.** |
| Pending submits | Text label swap + disabled (25 files `isSubmitting`, 44 `isPending`); 10 `aria-busy`; 82 live/alert regions; 59 files import Sonner; **0** `toast.promise`/`toast.loading`; only spinner in app is Sonner's loading icon (`motion-provider.tsx:36`) | Kibo `spinner` (source not portable — imports `@repo/shadcn-ui/...`) + patterns `spinner`/`sonner` | **Optional local add:** tiny `Spinner` for long-running actions only: bookings manifest export, admin bulk suspend/reactivate + reset link, payment retry, upload queue. Prefer `toast.promise` or inline spinner beside the unchanged label. Do not churn short RHF submits that already read "Saving.". |
| Keyboard hints | One raw `<kbd>` in `command-palette.tsx:169`; no shared component | Kibo pattern `kbd` (39) | **Tiny local add:** shared `Kbd` using semantic tokens. |
| Tooltips | Local `TooltipProvider` configured (300 ms); 5 feature files use Tooltip; many icon-only controls rely on `aria-label` | Kibo pattern `tooltip` (8) / Animate UI Tooltip wrapper | **Use existing local Tooltip** on icon-only controls (favourite, copy, share, print, mark-read) — optional, desktop-only value; `aria-label`s remain the accessible name. |
| Breadcrumbs | Local `Breadcrumb` used in flight detail, hotel detail, 3 airline moderator pages | Kibo pattern `breadcrumb` (14) | **Reuse local** on deep pages lacking one (admin subpages have subnav + headings; blog edit / itinerary edit may benefit). No catalog code. |
| Tabs indicator | `layoutId` motion in 4 files: `motion-primitives.tsx`, `quick-search-bar.tsx`, `bookings-tabs.tsx`, `hotel-search-form.tsx` | Animate UI Tabs wrapper | **Optional local port:** reuse the existing indicator on `SeatMapPicker` segment tabs. |
| Mobile nav | Header + mobile `Sheet` (focus-managed); mega-menu via Radix NavigationMenu | Animate UI `bottom-navigation` | **Skip** — navigation redesign, not an upgrade. |
| Theme | `ThemeToggle` Light/Dark/System dropdown with AnimateIcons | Animate UI `theme-toggler`, Kibo `theme-switcher` | **Skip** — local is a superset. |
| Upload / crop | `ImageUploadField` over local KiboDropzone + `ImageCropDialog` (`react-easy-crop`): sequential queue, JPEG/PNG preservation, 4096 px long edge, 5 MB cap; 3:2 blog/hotel, 4:3 activity; airline logos intentionally uncropped | Kibo `image-crop` (`react-image-crop`, new dep), `dropzone` (already local) | **Keep.** `image-crop` rejected. |
| Image viewing | `KiboImageZoom`: Radix Dialog lightbox, gallery arrows + thumbnails, keyboard support (190 lines) | Kibo `image-zoom` (upstream wraps uninstalled `react-medium-image-zoom`, 53 lines) | **Keep local.** |
| Payments | Stripe Elements + `PaymentMonitor` polling/retry + `RefundSummary` + `KiboStatus` | Kibo `credit-card` | **Reject** — PCI/stored-cards; new dep. |
| Auth | RHF + zod forms, `PasswordInput`, inline errors, server Alert, text-changing pending labels; `/verify-email` token-link flow | Animate UI `input-otp`, `questionnaire` | **Skip** — no OTP concept in backend. |
| Command palette | `cmdk` in Radix Dialog, grouped destinations, theme actions | Animate UI `command` wrappers / Kibo patterns `command` | **Keep.** |
| Tag entry | `KiboTagsInput` free-form chips (blog tags max 5×30; hotel amenities preserve case) used in `post-composer.tsx`, `hotel-profile-form.tsx`, `create-hotel-dialog.tsx`; `/api/tags` exists and is already fetched on `/blog` | Kibo `Tags` (Popover + `cmdk`, single-value, div-onClick chips) | **Add locally:** suggestion popover for **blog tags only**, using `/api/tags` results, keeping free-text add + caps. Do not swap the hotel amenity fields. |

---

## 5. Local Kibo ports vs upstream registry (is anything worth replacing?)

All nine local ports are deliberate re-implementations using project tokens, reduced-motion and a11y patterns — not stale copies. Re-syncing from upstream would break APIs/tests and re-import banned or uninstalled dependencies.

| Local file (`src/components/kibo/`) | Local lines | Upstream source (registry JSON) | Delta / verdict |
| --- | --- | --- | --- |
| `calendar.tsx` | 72 | ~497 lines, `jotai` + Command/Popover; compound Month/Year pickers | Local is a styled `react-day-picker` `DayPicker`; DatePicker/DateRangePicker already offer month/year `captionLayout="dropdown"` where needed. **Keep local.** |
| `choicebox.tsx` | 83 | ~114 lines, Radix radio-group + Field | Same role, local wired to existing radio primitives. **Keep.** |
| `combobox.tsx` | 159 | ~310 lines, controllable-state + Command/Popover; adds `ComboboxCreateNew` | Local supports options/clear/keywords/empty; no create-new flow is needed by any current consumer (airports, countries, cities, itinerary picker, moderator target). **Keep.** |
| `data-table.tsx` | 240 | Registry entry returned no source files | Local TanStack Table wrapper: sorting, column visibility, row selection, CSV export, EmptyState. **Keep.** |
| `dropzone.tsx` | 161 | ~203 lines, `react-dropzone` | Local adds reduced-motion and is wrapped by `ImageUploadField`. **Keep.** |
| `image-zoom.tsx` | 190 | ~53 lines, wraps `react-medium-image-zoom` | Different product: local is an accessible gallery lightbox. Upstream dep not installed. **Keep local.** |
| `rating.tsx` | 101 | ~244 lines, controllable-state | Local: readOnly (`role="img"`) + interactive radiogroup with hover preview, arrow/Home/End keys, press scale guarded by fine-pointer + reduced-motion. **Keep.** |
| `status.tsx` | 39 | ~63 lines | Styling-only chip; local semantic tokens. **Keep.** |
| `tags.tsx` | 111 | ~222 lines, Popover + Command, **single-value** `value?: string`, clickable `div` remove (has `biome-ignore` comments) | Different contract (single vs multi tag) and weaker a11y than local `KiboTagsInput` (real remove `<button aria-label>`). **Keep local; borrow only the suggestion-popover idea for blog tags.** |

---

## 6. Catalog verdicts

### 6.1 Animate UI primitives

**Animated wrappers (28 Base UI entries extracted; Radix/React Aria variants share the model):**

- **Port concept only:** `accordion`, `collapsible` (currently unused anywhere; needed for `/help`) plus the `auto-height` recipe.
- **Already local, do not swap:** `alert-dialog`, `checkbox`, `combobox`, `dialog`, `drawer`, `dropdown-menu`, `hover-card` (Radix export available), `navigation-menu` (site-nav), `pagination`, `popover`, `progress`, `radio-group`, `select`, `sheet`, `slider`, `switch`, `tabs`, `toast` (Sonner), `toggle-group`, `tooltip`. Swapping adds a dependency, conflicts with `LazyMotion strict`, and risks focus/exit-animation test regressions.
- **Not needed:** `context-menu`, `menubar`, `toggle`, `sidebar`, `preview-link-card` (no link-preview data), `questionnaire` (flight wizard is a bespoke 3-phase flow with accessible step nav).

**48 Animate UI own primitives — complete disposition:**

| Group | Slugs | Verdict |
| --- | --- | --- |
| Layout / nav | `auto-height`, `bottom-navigation`, `motion-grid`, `page-transition`, `pinned-list`, `scroll-fade`, `scroll-progress`, `spring`, `sidebar` | `auto-height` → local recipe for `/help` (+ optional draft banner). `scroll-progress` duplicates `ReadingProgress`. Others: nav redesign / marketing decoration / needs pinning data / fights App Router + `ViewTransitionLink`. Skip. |
| Numbers / copy / media | `counting-number`, `scrolling-number`, `sliding-number`, `copy-button`, `image-zoom`, `carousel` | Already local: `AnimatedNumber`/`AnimatedMoney`/`AnimatedCountdown`, `CopyButton`, `KiboImageZoom`, `ui/carousel` (Embla). Skip. |
| Buttons | `button`, `flip-button`, `icon-button`, `liquid-button`, `ripple-button` | Skip — local `Button` + AnimateIcons; decorative effects breach 150 ms press budget. |
| Text effects | `gradient-text`, `highlight-text`, `morphing-text`, `rolling-text`, `rotating-text`, `shimmering-text`, `sliding-text`, `splitting-text`, `swapping-text`, `typing-text` | Skip all — gradient text banned (§6); looping/morphing text hurts readability and motion discipline. |
| Decorative effects | `blur`, `click`, `effect`, `fade`, `highlight`, `magnetic`, `particles`, `shine`, `slide`, `tilt`, `zoom` | Skip — basics already covered with `m.*`; rest decorative. |
| Wrong domain | `code-block`, `github-stars`, `github-stars-button`, `input-otp`, `avatar-group` | Skip — no code content, no repo-star CTA, verification is token-link not OTP, no multi-person avatar surface. |
| Theme | `theme-toggler`, `theme-toggler-button` | Skip — local `ThemeToggle` already three-way. |

### 6.2 Kibo UI components (41)

| Component | Status | Verdict |
| --- | --- | --- |
| calendar, choicebox, combobox, data-table, dropzone, image-zoom, rating, status, tags | Local ports in `src/components/kibo/*` (see §5) | **Keep local.** |
| relative-time | Local `shared/relative-time.tsx` (hydration-safe, absolute title/fallback) in bell + notifications | **Keep local.** |
| qr-code | Local `qrcode.react` + `BookingQrCode` | Skip. |
| theme-switcher | Local `ThemeToggle` | Skip. |
| spinner | Imports `@repo/shadcn-ui/...`; not portable verbatim | **Port concept only** (local `Spinner`, optional). |
| banner / announcement | No persistent notice strip today | **Maybe** local semantic-token `banner` for unverified-email reminder; `announcement` is marketing — skip. |
| avatar-stack | No multi-person avatar surface | Skip (unless authors/collaborators expand). |
| mini-calendar | Local DatePicker/DateRangePicker + KiboCalendar already cover; upstream needs jotai+controllable-state | Skip. |
| pill | Duplicates Badge/`KiboStatus`; includes looping `animate-ping` | Skip. |
| comparison | Before/after slider; no content | Skip. |
| glimpse | Hover-card image preview; no link-preview data | Skip (maybe author hover-card preview later using local Radix HoverCard). |
| dialog-stack | Div-based stacked modals (`onClick`, no dialog role/focus trap), fixed `duration-300` | **Reject** — a11y + duration regression vs local Radix Dialog. |
| image-crop | `react-image-crop` (uninstalled), always PNG helper + size cap | **Reject** — duplicate of `react-easy-crop` + `ImageCropDialog`. |
| editor | Tiptap; core installed unused, ~10 extra uninstalled deps; backend stores plain text | **Skip** unless rich text becomes a product requirement (backend + schema + sanitisation first). |
| gantt | 4 uninstalled deps + time-scaled data model | Skip (optional future). |
| kanban / list / tree / deck / sandbox | Board/file-tree/presentation/sandbox domains; extra deps (`tunnel-rat`, modifiers, sandpack) | Skip. |
| code-block / snippet | No code surfaces; `shiki` uninstalled | Skip. |
| color-picker | Needs `color`; no user colour settings | Skip. |
| contribution-graph | Needs per-day activity API | Skip. |
| credit-card | Needs payment-icons pkg; Stripe Elements owns card entry; no stored cards | **Reject** (PCI scope). |
| cursor | Needs realtime presence backend | Skip. |
| marquee / ticker / reel / stories / video-player | Looping marquee/ticker, reels/stories, `media-chrome` video | **Reject/skip** — §6 bans looping decoration; no video/reels. |
| table (registry item) | Local `KiboDataTable` used in 9 modules; registry item wants `jotai` | Skip. |
| typography | Registry entry ships zero files | Skip. |

### 6.3 Kibo UI blocks (28)

All 28 are marketing-site blocks: `about`, `awards`, `blog`, `blogpost`, `careers`, `case-studies`, `case-study`, `changelog`, `code-example`, `codebase`, `collaborative-canvas`, `community`, `compare`, `compliance`, `contact`, `cta`, `download`, `experience`, `faq`, `feature`, `footer`, `form`, `hero`, `pricing`, `roadmap`, `stats`, `team`, `testimonial`.

- **Install count: 0.** Itinera has no pricing, careers, testimonials, team, changelog, community, compliance or contact pages; `/` is built around the search widget, cartographic hero and trip pillars. Swapping in `hero`/`cta`/`footer`/`stats` would erase product identity and likely import §6-banned patterns.
- **`faq` → `/help`:** the one genuine analogue; use as layout reference (grouped collapsible questions), implement with local Radix accordion port.
- **`blog`/`blogpost`:** marketing editorial layouts; Itinera has its own feed/card/composer/interactions.
- **`form`/`contact`:** no contact page; auth/moderator forms are RHF+zod with shared error summary.
- **`stats`:** marketing stat band; admin analytics already has `ItineraBarChart` + animated numbers + `KiboDataTable`.

### 6.4 Kibo UI patterns (~1101 demos, 53 categories)

Patterns are Scenario/variant recipes for shadcn-style primitives; no install. Category dispositions:

- **Actionable (local):** `kbd` (39) → shared `Kbd`; `sonner` (24) + `spinner` (17) → pending feedback for long actions; `breadcrumb` (14) → reuse local component on remaining deep pages; `empty` (22)/`skeleton` (30) → existing EmptyState/Skeleton; `field` (38)/`form` (42)/`input-group` (39) → existing FieldError/FormErrorSummary/PasswordInput; optional icon-leading Input treatment on admin/notification search.
- **Only with the `/help` work:** `accordion` (21), `collapsible` (23).
- **Already covered by local primitives:** `alert` (25), `alert-dialog` (39), `badge` (20), `button` (35), `calendar` (16), `card` (4), `carousel` (4), `chart` (70, Recharts), `checkbox` (12), `combobox` (42, cmdk), `command` (21), `date-picker` (8), `dialog` (17), `drawer` (22), `dropdown-menu` (30), `hover-card` (20), `input` (24), `input-otp` (20 — not a product flow), `label` (8), `pagination` (19), `popover` (15), `progress` (20), `radio-group` (9), `scroll-area` (8), `separator` (18), `sheet` (29), `slider` (29), `switch` (19), `table` (8), `tabs` (11), `textarea` (13), `toggle` (7), `toggle-group` (7), `tooltip` (8).
- **Irrelevant:** `aspect-ratio` (7), `avatar` (14), `button-group` (39), `context-menu` (27), `item` (10), `menubar` (10), `navigation-menu` (20).

---

## 7. Recommended work, with specifics

### 7.1 `/help` collapsible sections (highest-value catalog-backed change)

Current: `src/app/help/help-content.tsx` — 8 sections in 3 groups, rendered as always-open `<article id=... class="scroll-mt-24 rounded-2xl border ...">` cards (lines 146-165); topic nav links `href="#id"` with `aria-current` from an IntersectionObserver (lines 66-83, 114-125); search filters `SECTIONS` into `matches`.

Recipe:

- Replace each article body with a disclosure: either one Radix `Accordion.Root type="multiple"` per group (installed `radix-ui` exports `Accordion`, `Collapsible`, plus `RadioGroup` etc.) or a per-item `Collapsible`. Keep the `<article id={section.id}>` wrapper and `scroll-mt-24` so anchors and the IntersectionObserver still work; put the `<h3>` inside the trigger.
- Motion: `m.*` height/opacity with `--ease-out` ≤ 250 ms (within UI budget), chevron rotation ≤ 150 ms, `useReducedMotion()` → instant/opacity-only, no blur (Auto Height demo's `blur(4px)` + 400 ms is over budget). Or the CSS `grid-template-rows: 0fr → 1fr` technique; either way no new dependency.
- Search behaviour: when `needle` is non-empty, force matching sections open (and prevent collapse while searching); clearing the query restores default state. Clicking an anchor to a closed section must open it before/while scrolling (`hashchange` or link `onClick`).
- Accessibility: `aria-expanded`/`aria-controls` come with Radix; keep the no-results message (lines 127-131); the observer should track the article id, not an inner panel.
- Kibo `faq` block is a visual reference only; no install.

### 7.2 Blog tag suggestions (real functional add, zero new deps)

Current: `post-composer.tsx` lines 366-388 renders `KiboTagsInput` (free-form; chips + Enter/comma/Backspace; max 5 × 30 chars; lowercases). `/api/tags?page=1` already returns `{ tag, postCount }[]` (used in `src/app/blog/page.tsx:28`), so suggestions reflect real published tags. Typed tags that differ only by case/typo currently split tag pages.

Recipe: add an optional suggestions popover to `KiboTagsInput` (or a blog-only wrapper) built from local `Popover` + `cmdk` `Command` (both installed; same stack as `KiboCombobox` and the command palette): show top tags filtered by the draft, selecting adds a chip through existing `normalizeTag`/caps; free text still works. Alternative: reuse `KiboCombobox` with multiple-select logic. Do **not** install Kibo's `Tags` source (single-value API, div-onClick chips) and do not change hotel amenity fields.

### 7.3 Pending feedback for long-running actions (optional polish)

Existing labels already state pending for short forms. For slow/async-heavy actions add a tiny local `Spinner` (`LoaderCircle` + `animate-spin motion-reduce:animate-none`, `aria-hidden`, placed before the unchanged label) and/or Sonner `toast.promise`:

- `airline-moderator/bookings-manifest.tsx` export/download;
- `admin/accounts-table.tsx` bulk suspend/reactivate + reset-password link generation;
- `payments/booking-checkout-panel.tsx` / payment retry;
- `media/image-upload-field.tsx` upload queue (if not already showing per-file state);
- `notifications-inbox.tsx` mark-all-read.

Keep disabled state and labels ("Saving.", "Signing in.") — do not replace text with an icon-only spinner.

### 7.4 Tiny consistency items

- Shared `Kbd` component replacing the raw `<kbd>` in `command-palette.tsx:169`; use for any future shortcut hints. Semantic tokens only.
- Reuse existing `SlidingPill` / `layoutId` pattern on `SeatMapPicker` segment tabs (currently plain local Tabs).
- Optional: reuse local `Breadcrumb` on blog edit / itinerary edit pages (admin/moderator already have subnavs).
- Optional: existing local `Tooltip` on icon-only controls in booking cards/notifications if touching those files anyway.

### 7.5 Maybe later (explicit product/backend prerequisites)

- `banner`: only if an unverified-email reminder is wanted; style with semantic tokens (`border-status-pending/…` or `bg-muted`), dismiss stored per session, no dependency.
- `avatar-stack`: only with multi-author posts/collaborators.
- Author hover-card on bylines via installed `radix-ui` HoverCard.
- `editor` (Tiptap): only if post bodies become rich text; requires API contract + DB change + sanitisation; then add the missing Tiptap/lowlight/fuse/tippy packages deliberately, not as a registry paste.
- `gantt`: only if itinerary gains a time-scaled view; four new deps.

---

## 8. Page-by-page matrix (all 50 routes)

Legend: **Add/Port** = local work from catalog idea; **Keep** = existing local equivalent; **None** = catalog has nothing relevant; **Skip** = evaluated/rejected.

### Public discovery, flights, hotels (6)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/` | Hero + map artwork, QuickSearchBar tabs (animated indicator, pickers), "Where to next" stagger grid, CartographicHero globe, trip pillars, CTA | **None.** Kibo `hero`/`cta`/`footer`/`testimonial`/`stats` blocks are marketing templates; Animate UI text/particles/tilt banned or decorative. |
| `/flights` | FlightSearchBar (nuqs URL state, pickers, round-trip Switch), FlightResults (stagger, AnimatedMoney, EmptyState, PaginationBar), FlightFilters (Select, price inputs+Slider), idle/price-issue/error Alerts | **None.** Existing states covered by local Alert/EmptyState/PaginationBar. |
| `/flights/[id]` | FlightDetailView timeline, cabin cards, baggage/extras, policy, SeatMapPicker (Tabs/Select/seat grid) | **Port (small):** sliding indicator for seat-map tabs. Keep local Tabs; skip Animate UI Tabs wrapper. |
| `/flights/book` | 3-step wizard (review → passengers → summary), step nav `aria-current`, AnimatePresence phase swap, HoldCountdownBanner (AnimatedCountdown/Money), RHF passenger forms | **None.** Animate UI `questionnaire` duplicates a working accessible wizard. |
| `/hotels` | SSR search, HotelSearchForm (RHF+zod, RatingRadiogroup, GuestsRoomsPicker, Slider), HotelResultCard grid, pagination, idle/invalid/error/empty states | **None.** No mini-calendar need — DatePicker/DateRangePicker already support month/year dropdown. |
| `/hotels/[id]` | HotelDetailShell, HotelGallery (Embla + KiboImageZoom), amenities, policies, AvailableRoomsBookingPanel, reviews (KiboRating/StayReviewPanel/ReviewReplyForm), favourite | **Skip `image-crop`/`image-zoom`/`glimpse`.** Local zoom/gallery/crop already richer. |

### Bookings, checkout, payments (4)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/bookings` | BookingsTabs (`?tab=` + SlidingPill), flight cards, HotelReservationsTable (KiboDataTable+calendar), PaginationBar, CancelBookingDialog via ConfirmDialog + refund preview | **Keep.** Indicator + accessible confirm already present. |
| `/bookings/flights/[id]` | FlightBookingDetailView sections, HoldCountdownBanner, FlightChangeDrawer (Sheet + inline Stripe form), passengers, baggage, refund, history, e-ticket/QR cards | **Skip `dialog-stack`** (a11y + 300 ms). Optional pending polish on change/refund submit. |
| `/bookings/hotels/[id]` | HotelBookingDetail sections/status | **None** beyond optional pending polish. |
| `/checkout/[type]/[bookingId]` | CheckoutWithData/BookingCheckoutPanel: hold countdown, policy checkbox, pay button, stages, Stripe Elements, PaymentMonitor polling+retry, RefundSummary, KiboStatus | **Reject `credit-card`** (Stripe Elements, no stored cards). Optional `Spinner` on pay/retry. |

### Itineraries (6)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/itineraries` | Server list, ItineraryCard, pagination, header + CTA | **None.** |
| `/itineraries/new` | NewItineraryForm → ItineraryMetaForm (RHF) | **None** — local RHF + FieldError/FormErrorSummary cover pattern `form`/`field`. |
| `/itineraries/[id]` | ItineraryHeader, ItineraryDayView, CityGroupTimeline, BudgetSection (BudgetBreakdownPanel + DisplayCurrency, conversion alert, LinkedBookingsPanel) | **None.** |
| `/itineraries/[id]/edit` | ItineraryEditor: RHF details, SortableList days (dnd-kit), EditorDayCard activity DnD, EditorActivityDialog (native time), budget lines, EditorTransportPanel, FlightFinder, HotelFinder, ConfirmDialogs, ImageUploadField (4:3 crop) + KiboImageZoom | **Skip `gantt`/`list`/`kanban`** (deps + data model; sorting exists). Keep crop/zoom. |
| `/itineraries/explore` | Server search form (keyword/country/city/min-max days), PublicItineraryCard grid, ExplorePagination, idle/empty/error states | **None.** |
| `/itineraries/public/[id]` | ISR read-only: ItineraryHeader, CloneItineraryButton, PublicShareActions (copy/print/favourite/report), day view, timeline, PublicBudgetPanel | **None.** |

### Favourites, blog, public content (8)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/favourites` | Type filter nav buttons, AnimatedList/AnimatedListItem grid, FavouriteCard variants, remove ConfirmDialog, empty state, PaginationBar, FavouriteToggle optimistic toast + Undo | **None.** Already uses local motion primitives. |
| `/blog` | Server list, keyword/tag GET form (Input + datalist; fetches `/api/tags?page=1`), PostList, pagination/empty/error | **None.** Kibo `blog` block is marketing layout. |
| `/blog/new` | PostComposer: RHF title/body Textarea+counters (plain text, 20k max), KiboTagsInput, status Select, itinerary KiboCombobox, draft restore/discard banner, sticky action bar, PostPhotos (3:2 crop) | **Add:** tag suggestions from `/api/tags` in the tags field. **Skip `editor`** (plain-text backend, 10 extra deps). Optional AutoHeight reveal for draft banner. |
| `/blog/mine` | PersonalPosts: KiboStatus, edit/delete actions | **None.** |
| `/blog/[id]` | Server post, PostInteractions (like/bookmark/share/copy, paginated comments, comment Textarea, report/delete ConfirmDialog), ReadingProgress bar, KiboImageZoom gallery, meta | **Keep** ReadingProgress (duplicates `scroll-progress`); no install. |
| `/blog/[id]/edit` | PostComposer edit mode (same as `/blog/new`) | Same as `/blog/new` (tag suggestions). |
| `/authors/[id]` | AuthorPublications: posts + public itineraries, refetch/error | **Maybe later:** author hover-card preview (local Radix HoverCard). No avatar stack today. |
| `/tags/[tag]` | Server list of posts for tag | **None.** |

### Notifications and bell (1 route + bell popover)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/notifications` | NotificationsInbox: server page, URL `?page&unread`, KiboDataTable + RelativeTime, email status chip, per-row mark-read, All/Unread toggle, mark all read, EmptyState, PaginationBar, error alert, profile link; notification-bell popover with RelativeTime | **Keep** local relative time. Optional Spinner on mark-all-read. No catalog installs. |

### Auth, account, profile (7)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/login` | AuthShell, RHF, PasswordInput, inline errors, server Alert, pending label "Signing in." | **None.** `input-otp`/`questionnaire` irrelevant. |
| `/register` | Same form patterns | **None.** |
| `/forgot-password` | Auth form patterns | **None.** |
| `/reset-password` | Token form + password fields | **None.** |
| `/verify-email` | Server fetch by token, VerifiedCheckIcon, VerifyEmailActions (resend etc.) | **Skip `input-otp`** — link-token flow, no OTP codes/backend. |
| `/change-password` | RHF form, forced-by-admin variant | **None.** |
| `/profile` | ProfilePanel: email disabled, name/phone/country/currency, save toast + "Saving." label, deactivate button | **Skip `avatar-stack`.** |

### Help and legal (3)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/help` | HelpContent: search Input, topic anchors with `aria-current` + IntersectionObserver, 8 sections in 3 groups as always-open article cards, no-results message | **Add + Port (top pick):** Radix Accordion/Collapsible + AutoHeight-style motion; keep anchors/observer; auto-expand on search/anchor. Kibo `faq` block reference only. |
| `/privacy` | Static Card with headings | **None.** |
| `/terms` | Static Card with headings | **None.** |

### Admin (8)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/admin` | Server counts; AdminAnalytics: AnimatedNumber/Money, ItineraBarChart (Recharts), KiboDataTable providers, DateRangePicker | **None.** Charts/numbers/pickers exist; table already has EmptyState. |
| `/admin/accounts` | Bulk suspend/reactivate via checkbox selection, KiboDataTable, ResetUserPasswordButton Dialog with temp password, toast errors | **Port (optional):** spinner/toast.promise on bulk actions + reset link; keep Radix Dialog for temp password. |
| `/admin/audit-logs` | Server filter form, raw Table in focusable overflow-x-auto, AuditLogDetailSheet (Sheet) | **None.** |
| `/admin/bookings` | Server filter form + booking table + server pagination | **None.** |
| `/admin/moderators` | ModeratorCreateForm (RHF + KiboCombobox), success Dialog with temporary password | **None.** |
| `/admin/providers` | ProvidersTable (KiboDataTable) | **None.** |
| `/admin/reports` | Filter form + ReportsTable (hide/delete with reason Dialog/Input) | **None** beyond optional pending state. |
| `/admin/reports/itinerary/[id]` | Read-only itinerary via ItineraryDayView/CityGroupTimeline + ReportContentButton | **None.** |

### Airline moderator (3)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/moderator/airline` | Breadcrumb + AirlineSubnav; AirlineProfileWorkspace: AirlineLogoCard (uncropped by design), profile form, baggage policy, cancellation policy, CreateAirlineDialog | **None.** Forms covered; logo crop intentionally excluded. |
| `/moderator/airline/flights` | FleetManager: KiboDataTable, nuqs filters, empty/error states, FlightFormDialog (DatePicker + native time), CabinManagerDialog, CancelFlightDialog | **None.** Native time inputs deliberate/accessible; no gantt/mini-calendar. |
| `/moderator/airline/flights/[id]/bookings` | BookingsManifest: KiboDataTable, search Input, export/download toast, back link | **Port (optional):** toast.promise/spinner on export. |

### Hotel moderator (4)

| Route | Current UI | Catalog verdict |
| --- | --- | --- |
| `/moderator/hotel` | HotelModeratorSubnav; HotelProfileForm, HotelPoliciesForm (amenities via KiboTagsInput), HotelPhotosManager (3:2 crop), CreateHotelDialog, public link | **None.** Existing crop replaces Kibo `image-crop`; amenities need no suggestions dropdown. |
| `/moderator/hotel/availability` | OccupancyGrid: Table with from/to inputs, warnings, Tooltip | **None.** |
| `/moderator/hotel/reservations` | HotelReservationsTable: KiboDataTable + KiboCalendar, filters/page | **None.** |
| `/moderator/hotel/rooms` | RoomsManager + RoomFormDialog + RoomDatesDialog | **None.** |

---

## 9. Suggested sequence if adopted

1. `/help` accordion/collapsible port + tests (search auto-expand, anchors + `aria-current`, reduced motion, no-results).
2. Blog composer tag suggestions from `/api/tags` + tests (suggest, select, free text, caps, duplicate/case handling).
3. Optional pending polish on the slow actions listed in §7.3; shared `Kbd`; seat-map tab indicator.
4. Revisit "Maybe" items only with explicit product/backend decisions.
