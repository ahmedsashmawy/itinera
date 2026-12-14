# Itinera UX spec: what we take from JAL, Qatar and Singapore, and where we beat them

Sources (live studies in Brave via OpenChamber workers, 11 Dec 2026): [jal.md](jal.md), [qatar.md](qatar.md), [singapore.md](singapore.md), [inner-pages.md](inner-pages.md), [snapicon-inventory.md](snapicon-inventory.md). Every value below is either measured on those sites or an Itinera decision; decisions are marked **Decision**.

## 1. The one-line positioning

All three airlines sell one leg of a trip. **Itinera plans the whole trip**, so every borrowed pattern is bent toward the itinerary: the route line, the day strip, the hold, the budget.

## 2. Where all three fail (our edge)

| Gap seen on every site | Itinera rule |
|---|---|
| Calendar shows no prices (SQ even reserves an empty 47×14 px fare slot) | Show the cheapest fare under each date and shade cheap days. **Needs a backend endpoint** (`GET /api/flights/calendar?from&to&month` returning the lowest price per day); until then the slot is not drawn at all. |
| Focus rings invisible (`outline: 3px none` on JAL and Qatar, 1.4:1 on SQ's navy header) | One ring token everywhere: 2 px `--ring` with 2 px offset, checked on every surface, including the navy hero. |
| Validation colour-only (SQ) or unannounced (Qatar) | Text under the field, `aria-invalid`, `aria-describedby`, focus the first invalid field, polite live summary. |
| Autocomplete without semantics (SQ) or with loose matches (JAL "Tok" → Vladivostok) | Real combobox (`aria-activedescendant`, `option`s), strict ranking, matched substring highlighted, empty state inside the list. |
| Silent limits (Qatar's 9-passenger cap) or help that hides the Confirm button | The limit is stated in place; the + disables with a reason; popover body scrolls with Done pinned. |
| Mixed design systems (JAL ≥4, Qatar 2 subdomains, radii 4/5/6/10/64/9999) | One token set: radii 8 (fields), 12 (popovers), 16 (cards), full (pills). Nothing else. |
| Placeholder contrast 2.85:1 (`#999`) on JAL and SQ | Placeholders use `--muted-foreground` (≥4.5:1) and never replace a label. |
| Prices without basis ("EGP 31238") | `formatMoney` always, and the basis on the same line: "per person, return". |
| Mobile hides the job (SQ loses dates and Search at 375 px; Qatar's calendar clips Sunday) | Every field and the Search button stay visible on mobile; one month per sheet; fluid `minmax(0,1fr)` cells; body scroll locked under sheets. |
| Duplicate or mis-levelled headings, no skip link | One H1 per page, strict nesting, skip link first. |

## 3. The search surface (home and /flights)

**Decision: Qatar's single combined bar + JAL's browse picker + SQ's two-state field.**

- **Tabs:** Flights, Hotels. Below each tab label, one line of purpose (SQ): "Search flights and hold seats for 10 minutes", "Find stays for your trip". The active tab merges into the card (Qatar folder tab); the indicator is the dashed route line.
- **Trip type:** Return, One way (segmented control). Multi-city only if the API supports it (not today).
- **Bar:** `[From ⇄ To] [Dates] [Travellers and cabin] [Search]`, one bordered surface with internal 1 px dividers (Qatar), field height 64 px at rest.
- **From/To field, two states (SQ):** at rest shows the IATA code at 22/600 mono over the city at 14/400; on focus it expands into a labelled text input. Swap is a 32 px round button in the divider, rotating 180° in 200 ms.
- **Airport picker (JAL + Qatar + SQ):** groups in this order: Recent (this device), Near you (from profile country), Popular from your origin, then region tabs (Middle East and Africa, Europe, Asia and Oceania, Americas) with country subheads. Rows 48 px: city and country (16/500), airport name (14, muted), IATA right-aligned in a mono chip. Typing keeps group headers, highlights the match, ranks exact code first, then city prefix, then airport name. Empty state in the list: "No airport matches “xyz”. Try the city name." Virtualised with `@tanstack/react-virtual`.
- **Chaining:** choosing From opens To; choosing To opens Dates; Done on Dates opens Travellers only if it was never set.
- **Date picker:** two months on desktop (SQ half-pill month steppers on the edges), one month per screen in a mobile sheet. Past dates disabled with an accessible reason ("Unavailable, in the past"). Range shading at ≥3:1. Footer: summary ("Fri 12 Mar – Fri 26 Mar · 14 nights"), Reset, Done; Done disabled until the range is complete, with the reason as helper text. Day names read "Friday 12 March 2027, selected, departure".
- **Travellers and cabin (Qatar + JAL):** Adults 12+, Children 2–11, Infants under 2 (on an adult's lap). Rules in place: max 9 seats, infants ≤ adults; the + disables and the line under the steppers says why. Cabins cheapest first, as four choice cards. Summary: "2 adults · Economy" or "4 travellers · Business".
- **Search button:** the only orange element in the panel. Validation paints the bar's problem fields, not the whole bar.

## 4. Header, menus, chrome

- **Header (SQ shell, our colours):** 64 px, white in light / `--card` in dark. Logo left; Flights, Hotels, Itineraries, Stories; right side: theme toggle (Snapicon `sun-moon`), notifications bell, account menu.
- **Mega-menus (Qatar editorial idea, fixed ARIA):** click or hover-intent (150 ms delay), full-width sheet, 3 columns + one editorial image column. Image has `pointer-events: none` (Qatar's image steals clicks). Correct `aria-expanded`, no `aria-hidden` while visible, Escape closes, focus returns to the trigger.
- **Alerts bar (JAL):** one tinted line, 40 px, dismissible, only for real notices (hold expiring, payment failed). The seat-hold banner lives here across the booking journey.
- **Region and currency:** preferredCurrency only (no language switch today); a dialog with a searchable list, not an instant dropdown.
- **Footer:** four columns max, no link dump; cookie preferences re-entry link.

## 5. Page types

| Page | Pattern | Itinera detail |
|---|---|---|
| Flight results | JAL fare table semantics | Real table/list, mono times and prices, local time with timezone per leg, "3 seats left" only when true, sticky filter rail, a date strip (± 3 days) once the calendar endpoint exists. |
| Hotel search | Qatar tab shell | Map + list toggle, price per night and total, sticky filters, empty state with "Clear filters". |
| Hotel detail | Qatar sectioned page | One H1, breadcrumb Home › City › Hotel, gallery with keyboard lightbox, policy table, rating distribution. |
| Checkout | Qatar "what happens next" | Hold banner with threshold announcements, itemised summary, policy checkbox, Stripe PaymentElement themed to tokens, refund preview before cancel. |
| My bookings | Qatar 4-card explainer for empty state | Five status chips, Upcoming / Past / Cancelled groups, boarding-pass cards with the route line. |
| Itinerary | Nobody does this | Day rail with the dashed route, per-day budget, linked bookings, reorder, PDF. |
| Blog | JAL guide feed | Tag pills, author pages, real excerpts, Load more. |
| 404 and errors | Qatar recovery 404 | Plain sentence, search, three task links. |
| Admin and moderator | JAL table density | Sortable DataTable, ConfirmDialog for destructive actions, status chips. |

## 6. System values (decided from the measurements)

| Token | Value | Why |
|---|---|---|
| Container | 1200 px content, 24 px gutters | Between Qatar 1168 and JAL 1280; one width for header, body, footer. |
| Section rhythm | 64 px between sections, 40 px header→body, 16 px card gutter | Qatar's 8-based rhythm, measured. |
| Field height | 56 px (64 px in the search bar) | Touch-safe; matches the two-state field. |
| Radii | 8 / 12 / 16 / full | Replaces the 6+ radii seen on each site. |
| Motion | 150–250 ms, one `--ease-out`; popovers 160 ms in, 120 ms out | JAL 150 ms, SQ 200/300/400 ms band. |
| Image ratios | hero 3.33:1 desktop / 4:5 mobile, cards 16:9, guide tiles 3:2 | Fixed slots to prevent layout shift; `plaiceholder` blur. |
| Type | Schibsted Grotesk display, Onest UI, JetBrains Mono for codes, times, money | One family per role, self-hosted with `next/font`. |

## 7. Animated icons (Snapicon, free tier, no token)

Install: `npx shadcn@latest add https://snapicon.dev/r/<slug>.json` (verified: free slugs return 200, Pro return 401).

**Rule:** animate on hover/focus of the control that owns the icon (`trigger="manual"` + `useIconTrigger` on the parent so keyboard focus animates too), and on state change (copy → success, favourite → filled). Static icons in dense lists and tables stay Phosphor. `prefers-reduced-motion` disables all icon motion.

| Moment | Snapicon slug | Where |
|---|---|---|
| Notifications | `bell-icon` (have) | Header |
| Favourite | `heart-icon` (have) | Hotel cards, blog |
| Search | `search-icon` (have) | Header, command palette |
| Menu | `menu-icon` (have) | Mobile header |
| Share / copy reference | `share-icon`, `copy-icon` (have) | Booking detail |
| Delete | `trash-icon` (have) | Itinerary items, admin |
| Hold timer | `clock-icon` (have) | Hold banner |
| Flight | `plane-takeoff-icon` | Flights tab, results |
| Dates | `calendar-icon` | Date trigger |
| Location / explore | `map-pin-icon`, `compass-icon` (have) | Hotels, itineraries |
| Currency / region | `globe-icon` (have) | Header dialog |
| Account / sign out | `user-icon`, `log-out-icon` | Account menu |
| Success / warning / info | `circle-check-icon`, `alert-triangle-icon`, `info-icon` | Toasts, inline states |
| Ticket / print | `ticket-icon`, `printer-icon`, `download-icon` | Booking confirmation |
| Upload | `upload-icon` | Image uploads |
| Filter / edit / add / close | `filter-icon`, `edit-icon`, `plus-icon`, `close-icon` | Toolbars, dialogs |
| Swap | `arrows-swap-horizontal` | Search bar |
| Password | `eye-icon` (have), `eye-off-icon` | Password fields |
| Security / payment | `lock-icon`, `shield-check-icon` (have), `credit-card-icon`, `wallet-icon` | Checkout |
| Rating / save | `star-icon`, `bookmark-icon` (have) | Reviews, saved trips |
| Theme | `sun-moon-icon` | Header |
| Refresh / help | `refresh-icon`, `help-circle-icon` | Error states, help |

No animated icon exists at any tier for **hotel/bed** or **sort**; those stay Phosphor (`BedIcon`, `ArrowsDownUpIcon`). The image glyph is Pro only (`image-frame`); upload uses the free `upload-icon` instead.

Housekeeping: `snap-icon-slot.tsx` registers 11 of the 14 existing icons; `eye`, `menu` and `search` are missing from its map.
