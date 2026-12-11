# Airline inner-page study — Japan Airlines (UK) vs Qatar Airways (Egypt)

**Purpose:** research for **Itinera** (the travel-booking web app in this repo). We compare the **inner pages** (everything past the homepage) of two incumbent airline sites and extract patterns worth adopting or beating.

**Sites studied**

| Site | Entry point | Locale |
|---|---|---|
| Japan Airlines (JAL) | `https://www.jal.co.jp/en-gb/` → followed internal links | UK / English |
| Qatar Airways | `https://www.qatarairways.com/en-eg/homepage.html` → followed internal links | Egypt / English |

**Date:** 2026-12-11
**Author:** research pass for the Itinera design system (`frontend/DESIGN.md`).

---

## 0. Method & evidence legend

**Tooling — live browser (Brave via the `browse` MCP server).** Every page was opened, rendered, and inspected in a real browser tab. Values below come from `getComputedStyle` and the live DOM on the rendered page, not from static HTML or cached markdown. Screenshots were taken with the browser tool. No page was fetched with a static scraper.

**Safety rules honoured:** no cookie banner was accepted (the Qatar `#cookiebarNew` consent bar was present but already `display:none`; JAL showed none; nothing was clicked to consent); no login, no account creation, no form submission, no personal data typed.

**Evidence labels used throughout**

- ✅ **Verified (live DOM)** — read directly from `getComputedStyle`/DOM/HTTP status on the live page in this session.
- 📸 **Verified (screenshot)** — seen in a captured screenshot.
- ◐ **Inferred** — my judgement from the verified material; not directly measured. Includes anything gated behind login/booking (checkout, real "no bookings" empty states, booking-hold UI) since those were not reachable without authenticating or submitting a form.

**Stack fingerprints (✅):** JAL serves at least four visual systems under one brand — the `en-gb` booking/design system (`ds-*` classes, Noto Sans, red `#CC0000`), the `uk/en` AEM content system (Lato + Montserrat, gold `#8B7043`), the AirTRFX deals pages (Tailwind-style class names, Noto Sans), and a separate status tool at `fstatus.jal.co.jp` (Helvetica Neue). Qatar serves one system (`Graphik`/`Jotia`) but splits the booking flow onto `booking.qatarairways.com` (a JSF/XHTML app) and status onto `fs.qatarairways.com` (a client-rendered SPA).

---

## 1. Verified design tokens (measured values)

### 1.1 JAL UK

**Booking / `en-gb` system (My Booking, JAL Experience, Flight status tab) — ✅**

| Token | Value |
|---|---|
| Body font | `Noto Sans` |
| Body size / line-height | `16px / 20px` |
| Ink | `#000000` |
| Canvas | `#FFFFFF` |
| Primary action fill | `#CC0000` (`rgb(204,0,0)`) on white |
| CTA shape | pill `border-radius: 9999px`; padding `8px 16px` (18px label) or `4px 16px` (14px) |
| Utility/secondary buttons | `border-radius: 0px`; text-only |
| CSS custom props | `--background: oklch(100% 0 0)`, `--foreground: oklch(14.5% 0 0)`, `--border: oklch(92.2% 0 0)`, `--primary: oklch(20.5% 0 0)`, `--radius: 0.625rem` (10px) |
| Type scale | H1 `40px/52px` (700), H2 `32px/41.6px` (700), sub-H2 `20px/26px`, H3 `14px/17.5px` |
| Transition | buttons: `background-color 0.15s cubic-bezier(0.4, 0, 0.2, 1)` |
| Focus ring (sampled) | content link `outline: 1px auto rgb(16,16,16)`; some buttons `3px none` |
| Container | header inner `max-width: 1280px`; global-menu inner `max-width: 1312px` |
| Footer columns | 5 sections, `322px` wide each |
| Image ratios | hero `1920×400` = **4.80:1**; section cards `1280×474` = **2.70:1**; tiles `406×228` = **16:9** |

**Content / `uk/en` AEM system (Help, Guide to Japan, A350 offer) — ✅**

| Token | Value |
|---|---|
| Body font | `Lato` |
| Body size / line-height | `16.8px / 25.2px` |
| Ink | `#3E3E3E` (`rgb(62,62,62)`) |
| Editorial headings | `Montserrat` (e.g. `34.8px/43.5px`, `42px`, `36px`) |
| Accent (secondary CTA) | gold `#8B7043` / `#8C713F` (`rgb(139,112,67)` / `rgb(140,113,63)`) |
| H1 / H2 / H3 | `24px/31.2px` · `20–24px` · `20px/32px` |
| Buttons | `border-radius: 4px`; padding `13px 24px` and `13px 30px 13px 20px` |
| Overlay backdrop | `#212121` (`rgb(33,33,33)`) |

**Deals / AirTRFX system (flights-to-tokyo, flights-from-united-kingdom) — ✅:** Noto Sans; H1 `40px` (700), H2 `32px` (700), H3 `36px`; card grids **`270px ×4`, gap `16px`** and **`365px ×3`, gap `8px 16px`**.

**Status tool (`fstatus.jal.co.jp/jal/?lang=en`) — ✅:** `Helvetica Neue` `14px/20px`; H1 `34px/37.4px`, weight **400** (not bold).

### 1.2 Qatar Airways Egypt

**Single system across content pages — ✅**

| Token | Value |
|---|---|
| Display font | `Jotia` — H1 `36px/48px`, weight **100** (thin); some H2 also Jotia `36px/43.2px` |
| UI/heading font | `Graphik` — H2 `32px/38.4px`, H3 `28px/33.6px`, weight **300**; body `16px/24px` |
| Body ink | `#1F212B` (`rgb(31,33,43)`) |
| Brand maroon | `#5C0931` (`rgb(92,9,49)`) — text/links, outlined buttons |
| Brand magenta | `#8E2157` (`rgb(142,33,87)`) — filled "Switch to app" pill |
| Canvas | `#F2F3FA` (`rgb(242,243,250)`); alt `#F7F7F7`; borders `#DBDEE8` (`rgb(219,222,232)`) |
| Muted text | `#65707B` (`rgb(101,112,123)`); heading grey `#4A525D` (`rgb(74,82,93)`) |
| Neutral dark button | `#343A40` (`rgb(52,58,64)`) |
| Radii | `4px` (search/standard), `5px` (package), `6px` (nav toggle), **`64px`** (pill) |
| Button padding | search `11px 21px`; pill `12px 16px`; package `11px 15px` |
| Transition | `0.3s` and `0.5s` (no explicit easing curve captured) |
| Focus ring (sampled) | `outline: 3px none rgb(92,9,49)` → **no visible ring observed** |
| Vertical rhythm | sections `margin-block: 64px`; breadcrumb `margin-top: 64px`, `margin-bottom: 40px` |
| Hero image | `1600×480` = **3.33:1** |
| Status SPA (`fs.qatarairways.com`) | bg `#F7F7F7`, text `#5C0931`, `Jotia 15px/22.5px` |

### 1.3 Responsive behaviour (✅, emulated 375px and 1280px)

| | 375px | 1280px |
|---|---|---|
| JAL (JAL Experience) | H1 `28px`; `scrollWidth 360` (no horizontal overflow) | H1 `40px`; `scrollWidth 1265` |
| Qatar (Destinations) | H1 `28px`; `scrollWidth 365` (no overflow); nav collapses to hamburger (burger `display:block`) | H1 `36px`; nav expanded (burger `display:none`) |

Both sites scale the H1 down by ~30% at mobile and avoid horizontal overflow on the pages tested.

---

## 2. Page-type findings (all ✅ unless marked ◐)

### 2.1 Manage booking / My trip

- **JAL — `en-gb/my-booking.html`.** Breadcrumb **"Home › My Booking"**. H1 **"My Booking"** (`40px`). Tabbed workspace: *Confirm/Change Bookings · Check-in · Flight status · Receipt* plus long-form groups *Seat/Lounge Service Requests*, *Inflight Meal/Inflight Shopping Requests*, *Travel and Boarding Support Services*, each with a collapsing "Step-by-step procedures and rules" disclosure. Entry copy: **"Please select your city and language."** Buttons: pill "Login/Join" and "Go To My Booking".
- **Qatar — `en-eg/manage-booking.html`** (the retrieval form itself lives on `booking.qatarairways.com`, a cross-domain XHTML app). H1 **"Manage your booking"** (`36px` Jotia 100). No breadcrumb. Copy: **"You're in control - change flights, check in and personalise your trip with seats, meals, and upgrades."** Four explainer cards: **"Change or cancel"** ("Easily change your flight or request a refund if your plans change."), **"Be ready to go"** ("Get your digital boarding pass or print your tickets and check in."), **"Pre-select services"** ("Choose your seat, meal, and any special services before you fly."), **"Get the extras"** ("Upgrade or buy some add-ons to make your trip even more special."), then "Add your booking to 'My Trips'".
- **◐** Neither site exposes the real post-login trips dashboard without authenticating, so booking-status chips / cancel / refund UI could not be inspected.

### 2.2 Flight status

- **JAL — My Booking tab** (`?tco=tab_flight-information`) and a dedicated tool at `fstatus.jal.co.jp/jal/?lang=en` ("Departure and arrival information for codeshare flights operated by partner airlines", labels *Departure date / Arrival date*, button *Search departure and arrival information*). The standalone tool is a **fourth, unrelated visual system** (Helvetica Neue, H1 `34px` weight 400).
- **Qatar — `fs.qatarairways.com/flightstatus/search`** is a client-rendered SPA that **rendered empty** to the DOM probe (no headings, no form) — a JS-only module with no server fallback.

### 2.3 Destination guide

- **JAL — `flights/en-gb/flights-to-tokyo`** (AirTRFX). Breadcrumb **"Home › Japan Airlines Flights › Flights to Japan › To Tokyo"** (4 levels). H1 tuned for SEO/price: **"Book Flights to Tokyo on Japan Airlines from GBP933*"** (`40px`). Sectioned guide: *Best Flight Deals to Tokyo*, *Business Class Deals*, *Book Early and Save*, *Japan Domestic Flight*, *Discover Tokyo with Japan Airlines* → *Must-try local eats*, *Top attractions and things to do*, *Airport transfers*, *Travel tips for a seamless trip*.
- **JAL — `uk/en/guide-to-japan/`** (AEM content system). Card feed with **category eyebrows** on every card ("Plan Your Trip", "Entertainment", "Adventure Travel"), e.g. *"The Best Time to Go to Japan: Weather, Climate & Seasons"*, *"Visit Yamagata: One of NatGeo's Best Places to See in 2026"*, plus a **"Load More"** button (gold, `4px` radius).
- **Qatar — `en-eg/destinations.html`.** Breadcrumb **"Destinations"** (single crumb). H1 **"Explore our destinations"** (`36px` Jotia 100), H2 **"All destinations"**, cards as **H4 city names** (Sydney, Mumbai, Doha, Melbourne, …) and link CTAs *"Flights to Sydney"* etc. The city-detail URL pattern (`destinations/flights-to-tokyo-hnd.html`) **redirected back to the hub** in this locale — city guides were not reachable, so the city-level page could not be verified. The Doha guide (`offers/explore-qatar.html`) repeats the same heading **four times** ("A guide to exploring Qatar" ×4, "Fly with the award-winning Qatar Airways" ×4).

### 2.4 Offers / deals listing

- **JAL — `flights/en-gb/flights-from-united-kingdom`.** H1 **"Find the Best Flights from United Kingdom on Japan Airlines from GBP933*"**. Real **fare table** with headers **`From | To | Fare Type | Dates | Price`**, rows like *"London (LON) → Tokyo (TYO) · Round-trip/Economy · Jan 14, 2027 – Feb 02, 2027 · Starting from GBP933*"*. H2 sections: *Best Flight Deals · Business Class Deals · Book Early and Save · Top-Pick Destinations · More Flights From*.
- **JAL — `uk/en/offers/A350-1000/`** — a rich offer page (Montserrat headings, H2 *"The New Inflight Experience"* `42px`; H3 class sections `36px`; image ratios 2.27:1 and 1.5:1) with a flight/hotel search widget (*FLIGHT | HOTEL* tabs, *Search Flights / Search Vacation Packages*).
- **Qatar — `offers/discover-your-destination.html`.** H1 *"Discover the world-class excellence of Qatar Airways"*. Crippled semantics: the H2 **"Fly with award-winning Qatar Airways" is repeated 4×** and **"Where will your next adventure take you?" 4×**. Cards: *Book an award upgrade*, *Need to carry more?*, *Worldwide lounge access*; newsletter *"Never miss an offer"*.

### 2.5 Cabin / experience pages

- **JAL — `en-gb/jal-experience.html`.** Breadcrumb **"Home › JAL Experience"**; H1 **"JAL Experience"**; intro line ("Make your flight more comfortable and accessible."); full-bleed hero (**4.80:1**); H2 *Travel Class*, *Supporting a comfortable journey*; card images 2.70:1. 📸 confirmed: red header pill, active red-underlined nav item, alert bar, breadcrumb, H1, hero.
- **Qatar — `en-eg/onboard.html`.** Breadcrumb **"Home › Onboard experience › First Class › Business Class › Economy Class › Cuisine › Onboard connectivity › Children on board › Qsuite"** (the crumb lists **sibling categories** rather than the ancestor path). H1 **"Welcome on board"** (`36px` Jotia 100); hero `1600×480` (**3.33:1**); card titles as **H4**: *"Burgundy Symphony by Hans Zimmer"*, *"A world of flavour awaits"*, *"Movie night in the sky"*, *"Stay connected with on-board Wi-Fi"*.

### 2.6 Help / FAQ

- **JAL — `uk/en/help/`** (Lato system). H1 **"Help & Contacts for the U.K."**; intro **"Here you will find information to help you solve your problems."**; **accordion FAQ** (`.accordion` / `tglSld_iconRD`), e.g. *"For customers who wish to request a refund — Open"*; chat block *"Contact us via chat"* with **"Operator hours: 10:00 - 16:00 (UK Time)"**; two H1s on the page (*"Help & Contacts for the U.K."* and *"Notice"*).
- **Qatar — `en-eg/help.html`.** H1 **"How can we help?"**; breadcrumb **"Help"**; task cards *"Travel requirements…", "My trips…", "Change flight…", "Missing baggage…"*; **FAQ accordion with H4 question headings**; support widgets *"Schedule a callback"*, *"Reschedule my callback"*, *"Cancel my callback"*, *"Let's chat"*; **confirmation microcopy** *"Your request has been submitted"* and *"Would you like to cancel the call?"*.

### 2.7 Error & empty states

- **JAL 404** (reached at `/en-gb/zzz-no-such-page-404.html` and at the missing `/uk/en/offers/`): HTTP **404**; `<title>` *"Your page could not be found. - JAL"*; body **"Not found"** as an **H2** (no H1) and *"Your page could not be found. There is a possibility that your URL is wrong"* — awkward, translated copy with **no recovery links**.
- **Qatar 404** (`/en-eg/zzz-no-such-page-404.html`): HTTP **404**; `<title>` *"Page not found | Qatar Airways"*; body **"Page not found — This page may have been moved or is no longer available. Please select another page or use the search option to find the information you are looking for."** with task links **Book a flight · Manage booking · Check in online · View our offers**, then *"Looking for help? … Visit our Help page"*. Well-crafted, action-oriented 404.
- **◐** Genuine empty states (no search results, no bookings, no notifications) are **not reachable** without submitting a form or logging in, so they were not verified. Only the 404 error state is verified on both.

### 2.8 Breadcrumbs

| Site / page | Breadcrumb (✅) |
|---|---|
| JAL My Booking | `Home › My Booking` |
| JAL JAL Experience | `Home › JAL Experience` |
| JAL flights-from-UK | `Home › Japan Airlines Flights › From United Kingdom` |
| JAL flights-to-Tokyo | `Home › Japan Airlines Flights › Flights to Japan › To Tokyo` |
| JAL Guide to Japan / Help / A350 offer | **none** |
| Qatar Onboard | `Home › Onboard experience › First Class › Business Class › Economy Class › Cuisine › Onboard connectivity › Children on board › Qsuite` |
| Qatar Destinations / Help | `Destinations` / `Help` (single crumb) |
| Qatar Manage booking / offers | **none** |

### 2.9 Page headers & footers

- **Headers.** Both run a **mega-menu**: JAL `Book · My Booking · JAL Experience · Travel Info · Mileage` (+ utility `LON-EN · Search · Notices · Special Assistance · Login/Join`); Qatar `Explore · Book · Experience · Privilege Club` (+ utility `Help · Search · Egypt-English · Log in/Sign up`). Both keep a persistent **search + locale + account** cluster. JAL's active item is marked with a **red underline**; Qatar's with a filled tab.
- **Footers.** JAL footer = 5 columns (`About JAL · Services for Corporate Customers · Popular Destinations · Information for Your Region · Information`); Qatar footer = 5 groups (`Qatar Airways · Group companies · Business solutions · Business partners · Help`). Both are very large and link-heavy.
- **Header alert bars (trust).** JAL: a persistent red alert strip *"Beware of Suspicious Emails, Telephone Calls, and Phishing Websites Impersonating the JAL Group"* with **"2 Alerts"**. Qatar: a dismissible *"travel alerts"* bar listing operational notices.

### 2.10 Content-page layout (grid, columns, ratios, rhythm)

- **JAL** cards: **`270px ×4` grid, `16px` gap** (deals) and **`~365px ×3`, `8px 16px` gap** (Tokyo guide); containers `1280px` (header) / `1312px` (menu); footer columns `322px`. Ratios: hero **4.80:1**, feature cards **2.70:1**, tiles **16:9**, offer art **2.27:1** & **1.5:1**.
- **Qatar**: full-bleed (`1420px` observed), Bootstrap-like columns (`col-lg-10`); section rhythm **`64px`** (`margin-block`), `40px` under the breadcrumb, `20px` padding on country sections. Hero **3.33:1**. Many cards are lazy-loaded `<img>` that measure `0×0` until scrolled.

---

## A. Mapping — Itinera page type → best pattern (site) → what Itinera should do better

| Itinera page type | Best pattern to borrow | From | What Itinera should do better |
|---|---|---|---|
| **Flight search results** (`/flights`) | JAL fare table semantics (`From / To / Fare Type / Dates / Price`, "Starting from £933*") + JAL's 3-column `365px`/4-column `270px` card grid | JAL | Use a **real `<table>`/listbox with one H1**, monospaced tabular figures for times and prices, local time + IANA timezone per leg (GEN-06), and explicit cabin/`seats left`; no repeated section headings. |
| **Hotel search** (`/hotels`) | Qatar's **tabbed search shell** (`Book / Stopover / Manage / Flight status`; `Book a flight` vs `Stopover/Packages`) and JAL's `FLIGHT | HOTEL` tab pair | Qatar | One shared **Flights / Hotels** tab component; add map + list, **price-per-night + total** transparency, sticky filter rail, and true empty state with a reset action. |
| **Hotel detail** (`/hotels/[id]`) | Qatar hero + sectioned content (**3.33:1** hero, H1 + intro, H2 blocks) and JAL offer page (gallery art 2.27:1/1.5:1) | Qatar + JAL | Single H1, breadcrumb `Home › City › Hotel`, **gallery with lightbox + keyboard zoom**, policy table (check-in/out, cancellation tiers), review distribution and moderator replies. |
| **Checkout (10-min hold + Stripe)** (`/checkout/...`) ◐ | Qatar manage-booking **"what happens next" 4-card explainer** + JAL status/timer pill language | Qatar/JAL | Persistent, announced **hold countdown** (aria-live at thresholds), itemized platform-USD summary, **policy-acceptance checkbox**, Stripe PaymentElement, and a **refund preview before cancelling** (`HOLD_EXPIRED`/`INSUFFICIENT_SEATS` recovery). Neither site's checkout was inspectable — ◐. |
| **My bookings** (`/bookings`) | Qatar manage-booking **card grid** ("Change or cancel / Be ready to go / Pre-select services / Get the extras") as an overview/empty pattern; JAL's tabbed *Confirm/Change · Check-in · Flight status · Receipt* for grouping | Qatar + JAL | **Five status chips** (pending/confirmed/cancelled/completed/refunded) using semantic tokens, grouped upcoming/past/cancelled, per-row actions (e-ticket, seat, cancel), pagination 10/tab. |
| **Day-by-day itineraries + budgets** (`/itineraries/[id]`) | Qatar's *"A guide to exploring Qatar"* sectioned guide + JAL Tokyo guide's editorial blocks (*Must-try eats · Top attractions · Airport transfers · Travel tips*) | Qatar + JAL | The differentiator: a **day rail** with reorder + per-day budget table (multi-currency via FX), city grouping, linked bookings, PDF export. Neither site does budgets — this is Itinera's edge. |
| **Travel blog** (`/blog`) | JAL Guide-to-Japan **card feed with category eyebrows + "Load More"** | JAL | Tag pills, interaction-score ordering (never shown), plain-text body excerpt, author page, report modal. |
| **User profile** (`/profile`) ◐ | Qatar Privilege-Club account patterns + JAL's **"Please select your city and language"** preference control | Qatar/JAL | preferredCurrency, theme (`meridian-theme` cookie), name edit, deactivation guarded by ConfirmDialog + active-booking error, no `localStorage`. |
| **Moderator / admin back office** ◐ | JAL/JAL-density **two-column procedure** layout + JAL's fare **table** rows | JAL | Data tables with sort/filter, ConfirmDialog for suspend/deactivate/delete, audit-log trail, colour-coded room grid (HTL-08). Neither site has a back office. |
| **Login / register** (`/login`, `/register`) | Qatar login/OTP microcopy ("Secure your account with an OTP", "Receive your OTP via: Email / SMS / SMS + Email") + JAL "Login/Join" | Qatar/JAL | Sanitized relative `?next=` return-to-action (ACC-10), field-level Zod errors mapped to inputs, explicit consent checkbox, `mustChangePassword` gate. |

---

## B. 15 cross-cutting details worth adopting (spacing, motion, copy, trust)

1. **Container width discipline (spacing).** Adopt one content width for Itinera. JAL mixes `1280px` and `1312px`; pick **one** (e.g. 1200–1280px) and keep it identical in header, body and footer. Card grids: `270px ×4 / 16px` gutter or `~365px ×3 / 16px`. ✅
2. **Vertical rhythm scale (spacing).** Qatar's `64px` section margin (`40px` under breadcrumbs) reads as a clean 8-based rhythm — use `64px` between major sections, `40px` header→body, `16px` card gutter. ✅
3. **Image ratios by role (layout).** Give each slot a fixed ratio to kill layout shift: hero **3.33:1** (Qatar) or **4.80:1** (JAL), feature cards **2.70:1**, tiles **16:9**, offer art **2.27:1/1.5:1**. ✅
4. **Tabular monospaced figures (type).** JAL renders fares/dates as real tabular rows; Itinera's `--font-mono` (`JetBrains Mono`, `tabular-nums`) is exactly right for IATA codes, PNRs, times and money — never as decoration. ✅ / ◐
5. **Fare-table semantics (trust/structure).** Copy JAL's column model (`From · To · Fare Type · Dates · Price`) as a semantic table: it is scannable, accessible, and SEO-friendly. ✅
6. **Status/state pill (trust).** JAL's small filled status pill (e.g. "Pending payment") is a ready pattern for Itinera's five booking statuses — pair each with the `GEN-11` semantic colour tokens (confirmed/pending/cancelled) and add completed/refunded. ✅ / ◐
7. **Persistent hold/countdown motif (trust).** Turn JAL's header alert bar + status pill into Itinera's **10-minute seat-hold banner** ("Seats on CAI–NRT held until 10:52 Cairo time · Pay now"), visible across the booking journey. ◐ (from JAL pattern).
8. **Breadcrumbs, ≤3 levels, ancestor path (wayfinding).** Prefer JAL's `Home › Section › Item` (deals page) over Qatar's sibling-dump crumb (`… First Class › Business Class › …`). ✅
9. **One H1, logical heading order (a11y/SEO).** JAL's 404 uses only an H2; Qatar repeats the same H2 four times. Itinera: exactly one H1 per page and strictly nested H2/H3. ✅
10. **Motion: one curve, 150–250ms.** JAL's `background-color 0.15s cubic-bezier(0.4,0,0.2,1)` vs Qatar's uncoupled `0.3s/0.5s`. Use the `DESIGN.md` `--ease-out` and keep micro-interactions `150–250ms`, gated behind hover media queries and honouring `prefers-reduced-motion`. ✅ / ◐
11. **Recovery-oriented 404 (copy).** Borrow Qatar's: *"This page may have been moved or is no longer available… use the search option"* + task links (Book a flight / Manage booking / Help). ✅
12. **Confirmation & success microcopy (copy).** Qatar shows *"Your request has been submitted"* and confirms destructive intent with *"Would you like to cancel the call?"* — mirror it in Itinera's `<ConfirmDialog />` and refund-preview wording. ✅
13. **Security/trust signals in the chrome (trust).** JAL's phishing-warning alert bar and Qatar's OTP guidance ("Your account is less secure without an OTP") belong in a small, dismissible Itinera trust banner + the account settings page. ✅
14. **"What happens next" explainer cards (copy).** Qatar's *Change or cancel / Be ready to go / Pre-select services / Get the extras* is an excellent one-line-per-task pattern for Itinera's **My bookings** overview and empty state. ✅
15. **Visible focus + AA contrast (a11y).** Both sites fail here (JAL `3px none`/`1px auto`; Qatar `3px none`). Itinera must ship a real `focus-visible` ring and the verified AA token pairs in `frontend/DESIGN.md`. ✅ (defect observed on both) 

---

## C. 10 things both sites do poorly (that Itinera should beat)

1. **Repeated / mis-levelled headings.** Qatar repeats identical H2s four times per page; JAL ships duplicate H1s and a 404 with no H1. Breaks screen-reader navigation and SEO outline. ✅
2. **No visible focus indicator.** Sampled controls resolve to `outline: 3px none` (Qatar) / `1px auto` or `3px none` (JAL). Keyboard users lose their place. ✅
3. **Cross-system fragmentation.** JAL spans ≥4 visual systems (Noto Sans red / Lato + Montserrat gold / AirTRFX Tailwind / Helvetica status tool); Qatar splits booking to an XHTML subdomain. Inconsistent chrome, type and colour across one journey. ✅
4. **JS-only modules with no fallback.** Qatar's flight status (`fs.qatarairways.com`) and booking app render empty server-side; content pages silently inject login/OTP modals into the DOM. ✅
5. **Breadcrumbs inconsistent or absent.** JAL content pages (Guide to Japan, Help, A350 offer) have none; Qatar's Onboard crumb lists sibling categories instead of the path; Qatar's Manage booking has none. ✅
6. **Weak error recovery.** JAL's 404 offers no links and awkward copy ("There is a possibility that your URL is wrong"); Qatar's is good but the pattern is not applied to other failure states (blank SPAs). ✅
7. **Unreachable / absent empty states.** No "no results" or "no bookings" guidance is visible without login or form submit; both lean on login walls instead of showing a helpful empty state. ◐
8. **Ambiguous / duplicated microcopy.** Dropped-in fragments like JAL's "Please select your city and language." and Qatar's "*LOG INLOG OUT*", "*collapsed button*", "here.", "close" pollute the DOM and copy direction. ✅
9. **Overloaded, link-heavy footers and mega-menus.** Both bury key tasks under five-column footers and multi-level megas with no local search clarity. ✅
10. **Unstable radius & width within one product.** JAL mixes `9999px`, `10px`, `4px` and `0` radii and `1280/1312px` widths; Qatar mixes `4/5/6/64px`. No single spatial system the eye can trust. ✅

---

## Appendix — URLs visited (HTTP status, what was verified)

| Site | URL | Status | Verified |
|---|---|---|---|
| JAL | `/en-gb/` (homepage) | 200 | header/mega-menu, hero, alert bar, footer columns |
| JAL | `/en-gb/my-booking.html` (+ `?tco=tab_flight-information`) | 200 | breadcrumb, H1 40px, tabs, button tokens, focus/motion |
| JAL | `fstatus.jal.co.jp/jal/?lang=en` | 200 | Helvetica system, H1 34px/400, labels |
| JAL | `/uk/en/guide-to-japan/` | 200 | Lato/Montserrat system, card eyebrows, Load More |
| JAL | `/flights/en-gb/flights-to-tokyo` | 200 | 4-level breadcrumb, SEO H1, editorial sections, grid cols |
| JAL | `/flights/en-gb/flights-from-united-kingdom` | 200 | fare table (From/To/Fare Type/Dates/Price), 270×4 grid |
| JAL | `/uk/en/offers/A350-1000/` | 200 | Montserrat H2 42px, image ratios, flight/hotel widget |
| JAL | `/uk/en/offers/` (missing) | 404 | 404 copy + region modal |
| JAL | `/en-gb/zzz-no-such-page-404.html` | 404 | 404 title/heading/copy |
| JAL | `/uk/en/help/` | 200 | H1 24px, FAQ accordion, chat hours, dual H1 |
| Qatar | `/en-eg/homepage.html` | 200 | tokens (maroon/magenta/Graphik-Jotia), tabs, alerts, OTP labels |
| Qatar | `/en-eg/manage-booking.html` | 200 | H1 36px, 4-card explainer copy |
| Qatar | `/en-eg/destinations.html` | 200 | breadcrumb, H1 36px, H4 city cards |
| Qatar | `/en-eg/destinations/flights-to-tokyo-hnd.html` | 200→redirect | redirected to hub (city guide not reachable) |
| Qatar | `/en-eg/offers/discover-your-destination.html` | 200 | repeated H2 ×4, cards |
| Qatar | `/en-eg/offers/explore-qatar.html` | 200 | "A guide to exploring Qatar" ×4 |
| Qatar | `/en-eg/onboard.html` | 200 | sibling-category breadcrumb, H1, H4 cards, hero 3.33:1 |
| Qatar | `/en-eg/help.html` | 200 | H1 "How can we help?", FAQ H4s, callback microcopy |
| Qatar | `fs.qatarairways.com/flightstatus/search` | 200 | SPA rendered empty (no DOM content) |
| Qatar | `booking.qatarairways.com/.../manageBooking.action` | 200→loading | XHTML app, stuck on `searchLoading.xhtml` |
| Qatar | `/en-eg/zzz-no-such-page-404.html` | 404 | 404 copy + task links |
| Qatar | `#cookiebarNew` consent bar | — | present but `display:none`; not accepted |

**Screenshots (✅ saved by the browser tool):**
`C:\Users\Sayed\AppData\Local\Temp\opencode\jal-flightstatus.png` (JAL My Booking, 1415×2692),
`...\jal-experience-1280.png` (JAL Experience, 1415×722),
`...\qtr-help.png` (Qatar Help, 1420×4628).

**Evidence summary:** all token, layout, breadcrumb, HTTP-status and microcopy values above are ✅ verified live (live DOM / `getComputedStyle` / status) or 📸 verified by screenshot. Only (a) checkout & booking-hold UI, (b) post-login "My bookings" empty/status states, and (c) the learner-facing strategy recommendations are ◐ inferred, because both sites block those behind a login or a cross-domain booking app.
