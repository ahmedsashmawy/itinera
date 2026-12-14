# JAL UK (`https://www.jal.co.jp/en-gb/`) — UX teardown for Itinera

**Date of study:** 11 Dec 2026
**Method:** live browser session in Brave via the OpenCode `browse` MCP (Playwright-driven). Viewport **1430 × 722 CSS px** for desktop; **375 × 812, DPR 2–3, iOS Safari user agent** for mobile. A user-lent tab already on the page was used.
**Safety:** no cookie/consent banner was present on this session (I did not accept anything; nothing needed declining). No login, no form submission, no booking, no personal data. Only pickers, menus and dialogs were opened.

> **Verified** = read from the live DOM (`getComputedStyle`, `getBoundingClientRect`, ARIA snapshot) or measured in a screenshot.
> **Not verified** = could not be seen, or inferred.

---

## 0. How this study ended

Midway through, the site (Akamai) began returning **HTTP 403 "Access Denied"** after repeated reloads with a changed user agent. Per the tool's guidance I stopped rather than retry. Everything below was captured **before** the block, except the few explicitly marked items. The lent tab is currently showing the Akamai "Access Denied" page; a normal manual refresh later will clear it.

---

## 1. Page architecture (verified)

AEM (Adobe Experience Manager) server-rendered shell:

```
#wrapper
  .root
    .header                                   112 px tall
    .responsivegrid (importantNotice)          49 px  ← "2 Alerts" bar
    .breadcrumb                                 0 px (empty on home)
    main.contents                            6185 px
    .footer                                   701 px
```

Two separate front-end systems are mixed on one page, which explains several inconsistencies:

| Layer | Classes | Tech |
|---|---|---|
| Header / nav / hero / footer | `ds-*`, `c-heroImage`, `bx-wrapper` | AEM + jQuery + **bxSlider** (carousel) |
| Booking widget | `as-openTrigger`, `as-inputBase`, `asd-row`, `asa-trigger`, `p-moduleContentToggle` + Tailwind `pc:` / `sp:` prefixes, Radix `role=tab/combobox/dialog` | **React + Tailwind + Radix** islands |
| Region / login / date / passenger / class dialogs | `headerModal`, `ssd-*`, `snsc-*`, `date-selection-*` | more separate component sets (`ssd-`, `snsc-`) |

Base type: **`"Noto Sans", sans-serif`**, body **16 px / 20 px**, letter-spacing **0.48 px** on body and headline text (0.28–0.36 px on smaller UI). Page background white.

---

## 2. Header and global navigation (verified)

### 2.1 Header geometry

| Element | Measurement |
|---|---|
| Header height | **112 px** (utility row ≈ 53 px + nav row 47 px) |
| Alerts bar | **49 px**, directly under the header (`y = 112`) |
| Utility nav labels (Search, Notices, Special Assistance, LON-EN) | **11 px / 13.75 px, weight 400**, `#000`, hit area **42 px** tall |
| Login/Join button | bg **`#CC0000`**, text white, **14 px / 700**, padding **4 px 16 px**, radius **9999 px** (pill), height **34 px**, 1 px border |
| Logo link | 353 × 32 at x = 68 |
| Primary nav items | **16 px / 700**, padding **16 px 16 px 15 px**, height **47 px** |
| Active nav item | colour **`#CC0000`** + `border-bottom: 3px solid #CC0000` |
| Content container | **max-width 1312 px**, 16 px side padding → **1280 px** content, centred (so content starts at x = 68 on a 1415 px window) |

Nav items: **Book · My Booking · JAL Experience · Travel Info · Mileage**, plus a right-aligned **Help & Contacts** link on a second visual tier.

### 2.2 Mega-menus (verified)

- **Open/close:** each nav item is a `<button>` with `aria-haspopup="dialog"`, `aria-controls`, `aria-labelledby`, plus an `aria-expanded` toggle. Clicking toggles it. **Clicking the open item again closes it** (verified — my second click on "Book" closed it).
- **Hover:** the first hover produced a panel still at `visibility: hidden` / `opacity: 0`. I opened every menu by click, so **whether hover also opens them is not verified.**
- **Panel:** `position: absolute`, `x = 28`, `y = 112`, **width 1360 px**, `padding: 32px 0 0`, `border-radius: 0 0 8px 8px`, shadow `rgba(42,52,75,.04) 0 0 8px, rgba(42,52,75,.08) 0 16px 32px -8px`, white.
- **Grid:** 3 columns of **405–416 px** with a **437 px pitch** (≈ 32 px gutters).
- **Column heading:** grey bar **`#F5F6F6`**, `padding: 8px`, height **36 px**, **16 px / 700 / 20 px**.
- **Links:** **16 px / 400 / 20 px**, row height **22 px**, `padding: 1px 0`, near-black (`oklch(0.145 0 0)` ≈ `#0A0A0A`).
- **Section CTA:** one red-outline pill per menu ("Go To New Bookings", "Go To My Booking", …): white bg, red text, **18 px / 700**, padding **8 px 16 px**, height **48 px**, radius **9999 px**.
- **Close button:** 24 × 24 at the top right of the panel.
- Every menu block is present in the DOM at all times (`5` blocks), hidden until active.

Menu contents (verified):

| Menu | Panel height | Structure |
|---|---|---|
| Book | 344 px | 3 columns: *Ticket Bookings* (4 links) · *Fares, Schedules, and Route Information* (3) · *Plan Your Trip* (2) |
| My Booking | 226 px | 8 links, no column headings |
| JAL Experience | 226 px | 8 links, no column headings |
| Travel Info | 188 px | 6 links, no column headings |
| Mileage | 344 px | 3 headings (*JAL Mileage Bank*, *Earn and Use Miles*, *Status Program*), 9 links |

### 2.3 Search (verified)

Clicking **Search** opens an **inline pill input in the header** (240 px wide), magnifier prefix, `aria-label="Search"`, input **14 px / 400**, placeholder **"Enter a keyword"**. It is not a modal and does not dim the page.

### 2.4 Language / region selector (verified)

Button label **"LON - EN"** (11 px). Clicking opens a full-screen overlay:

| Part | Measurement |
|---|---|
| Overlay | `position: fixed`, `100% × 100%`, bg **`rgba(0,0,0,0.4)`**, z-index **1002**, `transition: 0.3s` |
| Panel | white, **532 × 410**, `x = 800, y = 64`, radius **16 px** (shadow computed as `none` — the overlay provides the separation) |
| Title | "Please select your city and language." (bold, ~22 px) |
| Close | **44 × 44**, colour `#666666` |
| City combobox | **344 × 48**, `border: 1px solid #999999`, radius **8 px**, `padding: 8px 16px` |
| Dropdown list | `role="listbox"`, `max-height: 340px`, `overflow: auto`, `padding: 8px`, radius **8 px**, shadow `rgba(42,52,75,.04) 0 0 8px, rgba(42,52,75,.08) 0 8px 16px -4px`; items `padding: 6px 16px`, 16 px |
| Languages | radios: **Local Language / English (checked) / 日本語** |
| Continue | `#CC0000`, **234 × 48**, **16 px / 700**, radius 9999 px |
| ARIA | `role="dialog"`, `aria-modal="true"`, `aria-labelledby="WA_label-header-region-title"` |

The list is **alphabetical by city**, not country: Abu Dhabi, Abuja, Accra, Amman, Amsterdam, Bangkok, Beijing, Bengaluru, Boston, Brasilia, Brussels, Bucharest, Budapest, Busan, Cairo, Casablanca, Chicago, Colombo, Copenhagen, Dalian, Dallas, Delhi, Doha, Dubai, Dublin, Frankfurt, Geneva, Guam, Guangzhou, Hanoi, Helsinki, Ho Chi Minh City, Hong Kong, Honolulu, Istanbul, Jakarta, Johannesburg, Kaohsiung, Kona, Kuala Lumpur, Lisbon, Ljubljana, **London**, Los Angeles, Luxembourg, Madrid, Manila, Melbourne, Mexico City, Moscow, …

### 2.5 Alerts bar (verified)

| Property | Value |
|---|---|
| Background | **`#FDF5F5`** (very light red/pink) |
| Height | **49 px**, full-bleed (x = 0, w = 1415) |
| Link text | **14 px / 700**, `padding: 8px 0`, height 48 px, near-black |
| ARIA | `role="region"`, `aria-labelledby="WA_importantInformationTitle"` |
| Controls | a **28 × 28** round toggle (radius 50 %) and a **44 × 44** button labelled **"open"** (the "+"), plus a right-side "2 Alerts" label |
| Messages | "Beware of Suspicious Emails, Telephone Calls, and Phishing Websites Impersonating the JAL Group" and "Capacity Limit for Carry-on Power Banks From January 1, 2027" — **each duplicated 3× in the DOM** (a loop/marquee) |

I saw the visible message change between screenshots taken minutes apart, so it **rotates**, but I did **not** measure the interval (my 8-second sampling window saw no change).

### 2.6 Hero carousel (verified)

| Property | Value |
|---|---|
| Component | **bxSlider** — `.bx-wrapper`, `.bx-pager-link`; wrapper 1280 × 544 at `y = 161` |
| Slides | **3** |
| Pager | three 24 × 24 `.bx-pager-link` items; the current one carries class **`active`** |
| Auto-advance | measured active index changing at **t ≈ 1.6 s and t ≈ 6.0 s** (500 ms sampling) → **≈ 4.4 s per slide** |
| Pause control | `.bx-stop`, 24 × 24, label **"Pause"**, toggles to a play glyph; clicking it stopped rotation (verified over the next 5 s) |
| ARIA | `role="region"`, `aria-label="Hero images"` |
| Overlay controls | dark rounded pill with dots + pause, centred near the bottom of the image |

---

## 3. Booking widget (verified)

White card **1280 px wide**, `border-radius: 16px 16px 8px 8px`, shadow `rgba(42,52,75,.04) 0 0 8px, rgba(42,52,75,.08) 0 8px 16px -4px`, pulled up over the hero with **`margin-top: -60px`**. Panel padding **2 px 32 px 32 px**.

### 3.1 Tab levels

**Level 1** — `Booking | My Booking | Check-in | Flight status` (`role="tablist"`, buttons `role="tab"` with `aria-selected`, `aria-controls`):

| State | Values |
|---|---|
| Inactive | bg **`#E2E7ED`**, text **`#333333`**, **18 px / 400 / 22.5 px**, height **58–59 px**, `padding: 20px 12px` |
| Active | bg white, text **`#2A344B`**, **18 px / 700 / 22.5 px** |
| Corner radii | first tab `16px 0 0`, last tab `0 16px 0 0` |
| Width | 319–320 px each (1280 / 4) |

**Level 2** — `Flight tickets | Award tickets` (a **third** tab, `Flight Ticket + Accommodation`, exists in the DOM at width 0 and is not visible at 1432 px):

| State | Values |
|---|---|
| Active | text **`#2A344B`**, **16 px / 700 / 20 px**, dark underline, `padding: 16px 8px 20px`, height 52 px |
| Inactive | text **`#666666`**, **16 px / 400** |

### 3.2 Trip type (a different design system — Radix/Tailwind)

`Round-trip | One-way trip | Multi-city`, `role="tab"`, height **32 px**, `padding: 4px 12px`, radius **4 px**, `border: 1px solid #D5D5D5`, **14 px / 400 / 20 px**, transition **0.15 s**.
Active = **`#2A344B`** fill with white label. Widths 104 / 120 / 96 px.

### 3.3 From / To

One shared bordered box holding two fields and an inline **swap** button:

| Part | Measurement |
|---|---|
| Field inputs | 548 px wide each, `role="combobox"`, `aria-haspopup="listbox"`, **16 px / 400 / 24 px**, placeholder **"Enter airport or city"** |
| Desktop trigger | separate `<button>` with `aria-haspopup="dialog"` (`pc:tw-inline-block sp:tw-hidden`) |
| Swap | **32 × 32**, radius **9999 px**, `border: 1px solid #E5E7EB`, white, accessible name "Switch departure location and destination" |
| Clear | a small × appears inside the field once a value is set |
| Selected value | "LON London" (code then city), updated to "HND Tokyo (Haneda)" after selection |

### 3.4 Date fields

Two segments inside one bordered row, each **299 × 70**, `padding: 8px 24px`, `aria-haspopup="dialog"`.
Labels: "Outbound flight date" / "Return flight date"; values render as **"December 20, 2026 (Sun)"**.
**Flaw seen:** at 1280 px the outbound placeholder renders truncated — **"Select your outbound flight da…"**.

### 3.5 Passenger field

**320 × 72**, white, `border: 1px solid #999999`, radius **8 px**, `padding: 12px 24px`, `aria-haspopup="dialog"`. Summary line "Adults 1".

### 3.6 Search button

bg **`#CC0000`**, white, **18 px / 700 / 18 px**, height **56 px**, radius **9999 px**, width 248 px, `padding: 0 16 px`. It is the only primary action.

### 3.7 Cabin class — **missing in round-trip / one-way** (verified)

Enumerating every control in the panel in round-trip mode returned **no cabin/class control**. Switching to **Multi-city** revealed a `Class : Economy Class` field (`ssd-trigger`) *and* the passenger field grew to 600 px. So cabin selection is present only in one trip type.

### 3.8 Multi-city mode (verified)

Selecting **Multi-city** does not just add rows; it shows an **"Itinerary patterns"** radio group first:

- **Open-jaw itinerary** (default) — "*This feature can be used when searching for open jaw itineraries (where the arrival destination on the outbound flight and the departure point on the return flight are different).*"
- **Multi-City Flight Tickets** — "*This feature can be used when searching for itineraries spanning three or more cities.*" with a diagram: **Sector 1** Tokyo → Kona, "*Travel from Kona to Honolulu by yourself.*", **Sector 2** Honolulu → Osaka, "*End the journey in Osaka.*"

Then: two **Outbound / Return** (`h3`) groups, each with From/To + a **Boarding Date** field; both legs are pre-filled with example dates (10 Jan 2027, 14 Jan 2027) and defaults are pre-populated ("LON London" appears in the *second* leg's destination and the *first* leg's origin).

The open-jaw option's left column rendered an **empty light-grey rectangle** where the neighbouring option has an illustration. I could **not** verify whether an image failed to load or the box is intentionally blank (the session was blocked before I could re-check).

### 3.9 Airport picker (verified) — the strongest part of the product

Desktop = **anchored popover** under the From field: `.asd-root`, **532 px wide**, `max-height: 606px`, `padding: 16px 0 0`, radius **8 px**, shadow `rgba(42,52,75,.08) 0 8px 16px -4px, rgba(42,52,75,.04) 0 0 8px`.
Mobile = **full-screen sheet** (see §5).

| Part | Measurement |
|---|---|
| Region tabs | `All | Japan | Overseas`, `role="tablist"`, each **177 px × 48 px**; active = **`#CC0000`**, **16 px / 700 / 16 px** with a red bottom border; inactive **`#6B7280`**, 16 px / 400 |
| Accordions | `Japan · Asia and Oceania · East Asia · Europe · Hawaii / Guam / Palau · USA / Canada / Mexico / Central America · Central and South America` — buttons with `aria-expanded`, height **60 px**, `padding: 16px 8px`, **16 px / 700 / 20 px**, colour **`#0F172A`** |
| Scroll panel | `.asd-scrollPanel`, `max-height: 542px`, `overflow: auto`, `padding: 0 24px 24px` |
| Country sub-headings | "Iceland", "Ireland", "Italy", … |
| Option row | `role="option"`, height **48 px**, `padding: 0 16px`; label **14 px**, `#1F2937`; **IATA code right-aligned** at x ≈ 557 (e.g. `Reykjavik (All airports) … REK`, `Cork … ORK`, `London (Heathrow) … LHR`) |
| Selected row | light grey fill |
| Grouping | "Overseas" trip: `Europe → United Kingdom → London (All airports) LON / London (Gatwick) … LGW / London (Heathrow) … LHR / Manchester MAN / …` |

**Type-ahead:** typing `Tok` gave `Tokyo TYO`, `Tokyo (Haneda) HND`, `Tokyo (Narita) NRT`, `Tokunoshima TKN`, `Tokushima TKS` — then, unexpectedly, `Memanbetsu MMB` **and** `Vladivostok VVO`. Results stayed grouped under **Japan** / **Overseas** headings, and the **region tablist disappeared while typing**. I could not verify the ranking algorithm, so I cannot say whether the two extra rows are a bug or an intentional "nearby/other" rule.

**Keyboard (verified):** `ArrowDown` moves focus from the input **into the option list** (`document.activeElement` becomes a `<button role="option">`, id `…listbox-suggest-suggest-japan-HND-1`); `Enter` selects, closes the popover and **returns focus to the field's trigger button**; `Escape` closes.

### 3.10 Date picker (verified)

Desktop dialog `#:r5:-dialog`: **718 × 636** at (101, 164), white, radius **8 px**, `padding: 24px`, `aria-modal="true"`, `aria-labelledby=":r5:-dialog-title"`, shadow `rgba(0,0,0,0.1) 0 1px 5px 0`.

| Part | Measurement |
|---|---|
| Title | "Boarding Date", **24 px / 700 / 32 px**, `#0F172A`, centred, `padding-bottom: 24px` |
| Months | **two side by side** (December 2026, January 2027), each grid 323 px wide |
| Month label | **16 px / 700 / 20 px**, `#1F2937`, letter-spacing 0.32 px |
| Weekday row | **14 px / 700 / 17.5 px**, `#6A7181`, letter-spacing 0.28 px, single letters `S M T W T F S` |
| Day cell | **36 × 36**, **16 px / 600 / 20 px**, `#1F2937`, letter-spacing 0.32 px |
| Today | 1 px **black ring** (`box-shadow: 0 0 0 1px #000`), radius 9999 px; `aria-current="date"` |
| Disabled | grey numerals; accessible name carries **"Not Usable"** |
| Holiday | accessible name carries **"Holidays"** (e.g. "Friday, January 1, 2027, Holidays") |
| Selected | **`#333333`** filled circle, radius 9999 px; aria-label becomes **"Outbound, Sunday, December 20, 2026"** |
| Month nav | **32 × 32**, radius 9999 px, **24 px / 700**; "Previous month" disabled at month 1 with `opacity: 0.4` and `#CBD5E1` |
| Footer | **"Reset calendar"** (text link, **`#4C559B`**, 16 px / 700) + **"Confirm"** (`#CC0000` pill, **358 × 48**, 18 px / 600) |
| **Fares** | **none** — I searched the panel for currency/`from` strings and found none |

**Validation (verified):** with no date chosen, `Confirm` is **enabled**; pressing it shows an inline error **"Please select a date."** — `#A30000`, **14 px**, `padding: 8px 12px`, radius **6 px**, full width, no background fill — and the dialog **stays open**.

### 3.11 Passenger picker (verified)

Dialog `#passenger-selection-dialog`: **400 × 502** at (716, 204), radius **8 px**, shadow `rgba(42,52,75,.04) 0 0 8px, rgba(42,52,75,.08) 0 8px 16px 0`, `aria-labelledby="snsc-title"`.

| Part | Measurement |
|---|---|
| Title | "Number of people" |
| Helper | "*A maximum of 9 persons (adults and children) can be booked together, excluding accompanying infants.*" |
| Info link | "Children and Infants" (`#4C559B`) |
| Rows | **Adults** "Ages 12 and up" = 1 · **Children** "Ages 2 to 11" = 0 · **Infants** "Ages 0 to 1" = 0 — labels **14 px / 700** |
| Steppers | **24 × 24**, radius 9999 px, 1 px border; enabled border `#666666`, disabled `#D5D5D5` with `#999999` glyph; the "−" is disabled at 0 |
| Confirm | `#CC0000` pill, **350 × 48**, **18 px / 700 / 22.5 px** |

### 3.12 Cabin dialog (multi-city only) (verified)

`ssd-surface ssd-modal-fluid`, **392 × 448**, radius **12 px**, `role="dialog"`.
Options `role="radio"`, each **344 × 64**, `padding: 16px 8px`, radius **8 px**, **14 px / 700**:
**Economy Class (checked) · Eligible for Upgrade Award · Premium Economy Class · First/Business Class**.
Confirm = red pill, 344 × 48, 18 px / 700.

### 3.13 Trip-type state persists

After a reload the widget came back in **Multi-city** (my earlier selection), so the choice is persisted (most likely `localStorage`/session). I did not verify the storage key.

---

## 4. Other home sections (verified unless noted)

- **Hero** — 1280 × 544 (see §2.6). Per-slide structure is `<h2>` = small eyebrow text (16 px / 400) and `<p>` = the big headline (**32 px / 700 / 48 px**), with an 18 px / 400 sub-line. Two buttons are outlined pills, e.g. "Find the best flights", "Learn more and book now".
- **Prompt tiles** — a white pill row under the widget: **Mileage** and **JAL Newsletter** with 16 px / 700 labels.
- **"Travel safely and comfortably with JAL"** — two text+image columns with outlined pill CTAs ("JAL Inflight & Lounge Experience", "Services by Class").
- **"Start planning your trip"** — *Book* and *All Special Fares* tiles; "Latest JAL Updates & Special Offers" (JAL app), newsletter block.
- **"The joy of flying…"** — Status Program / JAL Mileage Bank / JAL Newsletter blocks.
- **Topics** — "Fly to Higher Status", "JAL Chat Support" cards.
- **Notices** — 3 list items (fuel surcharge, Amadeus unauthorised access, Ebola travel restrictions) + "All Notices".
- **Section rhythm** — `.p-top-plane__inner`: `max-width: 1280px`, `padding-top: 96px`, `padding-bottom: 112px`.
- **Footer** — 701 px tall, transparent background (sits on the white page). `nav.ds-footer__container` has `padding: 56px 80px 24px`; link text **14 px / 400 / 17.5 px**, `#333333`; columns **322 px** wide at x = 80 / 434 / 789 → **354 px pitch (32 px gutters)**. Column headings: *About JAL*, *Services for Corporate Customers*, *Popular Destinations*, *JAL Social Media and Apps*, then a second row *Information for Your Region*. 9 social/app links, APEX World Class and Skytrax 5-Star badges, a 1 px divider, a legal row (Terms of Use, Protection of Personal Information, Cookie Usage, Web Accessibility, Trademark, Site Map, System Maintenance, Conditions of Carriage) and a **black bar** with the logo and "Copyright © Japan Airlines. All rights reserved."

---

## 5. Mobile at 375 px (verified)

**Important:** the site is only responsive if the **user agent looks mobile**. On the desktop UA with a 375 px viewport the page served `<meta name="viewport" content="width=1312">`, so the layout viewport stayed 1312 px and Chrome scaled it to 0.286× (`visualViewport.width = 1312`). Switching to an iOS Safari UA made it `<meta name="viewport" content="width=device-width, initial-scale=1">` with a true 375 px layout.

At 375 px with a mobile UA:

| Part | Behaviour |
|---|---|
| Header | **56 px** tall; logo (220 px) + an account icon + a **Menu** button (hamburger); no LON-EN text, no Search/Notices labels |
| Alerts bar | message truncated with an ellipsis ("Capacity Limit for Carry-on …"), external-link icon, pause button, "+" |
| Hero | full width, headline + "Learn more" pill, dark rounded pager/pause pill near the bottom |
| Level-1 tabs | replaced by **accordions**: *Booking* (`aria-expanded="true"`), *My Booking*, *Check-in*, *Flight status*. The `role="tablist"` is `display: none` (`u-d-none--sp`) |
| Level-2 tabs | Flight tickets / Award tickets still a tablist; trip-type segmented control wraps |
| Airport field | a plain **text input** (139 × 48) — the desktop trigger is `sp:tw-hidden` and 1 × 1. Tapping it opens a **full-screen sheet**, not a dropdown |
| Airport sheet | `.as-mobileModalOverlay` `position: fixed` 375 × 812, bg `rgba(0,0,0,0.4)`, **z-index 9999**; panel `.as-mobileDropdown` 375 × 671 at y = 141; a **grab handle**, an **×** close, a **centred "From" title**, a full-width search field, a divider, then accordions **without the region tabs** (Asia and Oceania, East Asia, Europe expanded, Hawaii/Guam/Palau, USA/Canada/Mexico/…, Central and South America). 330 options; rows identical to desktop (label + right-aligned code, 48 px) |
| Date sheet | `.date-selection-mobile-fullscreen-sheet`, **375 × 812**, one month at a time as a **13-month vertical list** (Dec 2026 → Dec 2027); 399 buttons; sticky footer with a small label **"Boarding Date"**, the formatted value **"Sunday, January 10, 2027"**, a full-width red **Confirm** and **Reset calendar** |

---

## 6. Spacing system (verified)

| Token | Value |
|---|---|
| Content max-width | **1312 px**, 16 px side padding → **1280 px** usable, centred |
| Header | 112 px; alerts bar 49 px |
| Hero | 1280 × 544 |
| Widget overlap | **−60 px** margin-top |
| Section padding | **96 px** top / **112 px** bottom on the "plane" section |
| Grid gutter (menu) | **32 px** (437 px pitch on 405 px columns) |
| Grid gutter (footer) | **32 px** (354 px pitch on 322 px columns) |
| Radii | **9999 px** pills and circular controls · **16 px** top of the booking card · **12 px** cabin dialog · **8 px** popovers, listboxes, inputs, cards · **6 px** inline error · **4 px** trip-type buttons |
| Shadows | two-layer, brand-tinted: `rgba(42,52,75,.04) 0 0 8px` + `rgba(42,52,75,.08) 0 8px 16px -4px` (popovers/modules); `rgba(0,0,0,.1) 0 1px 5px` (date dialog) |
| Transitions | **0.15 s cubic-bezier(0.4, 0, 0.2, 1)** on buttons; **0.3 s** on the region-modal overlay |
| Type scale | 11 px (utility) · 14 px (picker rows, footer, small UI) · 16 px (body, nav, tabs) · 18 px (widget tabs, sub-headline) · 24 px (dialog titles) · 32 px (hero headline) |
| Letter-spacing | **0.48 px** (body/headline), 0.32–0.36 px (smaller UI), 0.28 px (weekday labels) |

---

## 7. Accessibility (verified unless noted)

**Good**
- `role="tablist"` / `role="tab"` with `aria-selected` and `aria-controls` throughout.
- Popovers: `role="dialog"`, `aria-modal`, `aria-labelledby` on the real modals; `role="listbox"` with `role="option"` for the airport list.
- `aria-expanded` on accordions and nav items; `aria-haspopup` on triggers.
- Date cells carry rich accessible names: **"Not Usable"** for disabled, **"Holidays"** for holidays, **"Today"**, and **"Outbound, …"** once chosen.
- Hero and alerts bar are labelled regions (`role="region"` + `aria-label`/`aria-labelledby`).
- Focus returns to the trigger after a selection.

**Problems**
- **Placeholder contrast:** `#999999` on white = **2.85 : 1** — fails WCAG AA (4.5 : 1) and even 3 : 1. Disabled dates use the same grey (2.85 : 1), though disabled content is exempt.
- **Heading semantics don't match the visual hierarchy:** the 32 px hero headline is a `<p>`, while the 16 px eyebrow is the `<h2>` (and an `<h1>` sits at 16 px). Screen-reader users get a heading tree that contradicts what sighted users see.
- **A Japanese language code leaks into the English site:** the trip-type tablist's accessible name is **`"旅程タイプ"`**.
- **Airport options are `<button role="option">`** — workable, but buttons inside a listbox are an unusual pattern and can confuse AT that expects `option` semantics with `aria-selected` management on a listbox container.
- Generated React ids leak into the DOM and accessible-name wiring (`:r4:-WA_menuTitle-departure`, `#:r5:-dialog`).
- Link accessible names append "Open in New Window" as running text (e.g. *"Special Assistance Open in New Window"*).
- **Focus rings:** not verified. I attempted a Tab-through of the widget but the page was already Akamai-blocked. Only one thing was sampled before the block: the widget's option buttons show the browser default `outline: 1px auto oklab(0.708 0 0 / .5)`, i.e. **no custom focus-visible style was defined for them**.

---

## 8. (A) 15 details worth adopting

1. **One From/To box with an inline swap.** The two airports sit inside a single bordered control with a 32 × 32 circular swap between them. *Why it helps:* the traveller reads the pair as one "route" object, and swapping is a single tap instead of two field edits.
2. **Airport picker: region tabs → accordion regions → country groups → `City (Airport) + IATA` rows.** *Why it helps:* a first-time flyer can browse by continent; an expert types three letters. The right-aligned monospace-ish IATA column makes codes scannable.
3. **Type-ahead that keeps its grouping.** Searching still shows a `Japan` / `Overseas` spine. *Why it helps:* the traveller keeps geographic context while the list narrows.
4. **Code-then-city selected state ("LON London", "HND Tokyo (Haneda)").** *Why it helps:* the code is what appears on the boarding pass; showing both removes the "which London airport did I pick?" doubt.
5. **Date value formatted with the weekday — "December 20, 2026 (Sun)".** *Why it helps:* day-of-week is the thing travellers actually plan around.
6. **Date dialog footer = summary + Reset + Confirm.** *Why it helps:* changes are staged, not instantly applied, so a mis-tap is one Reset away, and the footer always states what will be committed.
7. **Accessible date names that say *why* a date is unavailable** ("Not Usable", "Holidays", "Today"). *Why it helps:* assistive-tech users get the reason, not just a grey box.
8. **Passenger picker states the rule, not just the control** ("A maximum of 9 persons (adults and children) can be booked together, excluding accompanying infants") and labels each row with an age band ("Ages 12 and up", "Ages 2 to 11", "Ages 0 to 1"). *Why it helps:* it prevents the classic "why can't I add a 3rd infant?" dead end.
9. **Disabled steppers at the limit.** The "−" is visibly disabled at 0 rather than silently doing nothing. *Why it helps:* it teaches the boundary without an error message.
10. **Mobile date sheet with a sticky footer summary** ("Boarding Date / Sunday, January 10, 2027" + Confirm + Reset). *Why it helps:* on a phone the calendar fills the screen, so the committed value has to live in a fixed strip the user can always see.
11. **Multi-city "Itinerary patterns" explanation before the fields.** It names *open-jaw* and *multi-city* and explains the self-transfer ("Travel from Kona to Honolulu by yourself"). *Why it helps:* multi-city is where bookings go wrong; explaining the two shapes first prevents a wrongly built itinerary.
12. **Alerts bar as a tinted, single-line, dismissible/expandable region** (`#FDF5F5`, 49 px, "2 Alerts", a "+" to see all). *Why it helps:* operational notices get noticed without stealing a whole screen from the booking task.
13. **Carousel with an explicit Pause button next to the dots.** *Why it helps:* WCAG 2.2.2 compliance and a real courtesy for slow readers; the control is a visible target, not a hover-only affordance.
14. **Language/region as a proper dialog: searchable city list + one language radio + one Continue.** *Why it helps:* changing region is a deliberate, reversible action with an obvious commit, instead of an instant-navigate dropdown.
15. **A consistent pill/card radius language** (9999 px pills, 16/12/8 px containers), one brand red (`#CC0000`), one navy (`#2A344B`), and one two-layer tinted shadow. *Why it helps:* the product feels like one thing even though it is assembled from several frameworks — and a reusable token set is cheap to keep consistent.

---

## 9. (B) 10 flaws / frictions, and how a better product solves them

1. **Fixed 1312 px layout for non-mobile user agents.** With a desktop UA in a narrow window the site pins `width=1312` and scales the page down (measured scale 0.286) instead of reflowing. Split-screen and tablet users get a shrunken desktop page.
   *Better:* make `width=device-width` unconditional and let CSS media queries do the work; UA sniffing for layout is not a responsive strategy.
2. **Placeholder contrast fails AA.** `#999999` on white = **2.85 : 1**, used for every field placeholder ("Enter a keyword", "Enter airport or city", "Select your outbound flight date").
   *Better:* placeholders at ≈ `#6B7280` or darker (≥ 4.5 : 1), and don't rely on placeholder-only labels — keep a persistent label above the value.
3. **Truncated placeholder inside the date field** — "Select your outbound flight da…" at the normal desktop width.
   *Better:* shorter copy ("Departure date"), a two-line allowance, or an ellipsis-free label with the hint moved to a helper line.
4. **Cabin class exists only in Multi-city.** Round-trip and one-way have no cabin control, and the field appears (with a different component, `ssd-`) only when you pick Multi-city.
   *Better:* one consistent cabin control in all trip types, defaulted from the traveller's last choice, with the same component everywhere.
5. **No price anywhere in the date picker.** The calendar labels holidays and unavailable days but shows no fares, so comparing "cheap week vs expensive week" means running a search per date.
   *Better:* show the lowest one-way/return fare per date (with a " + taxes" convention), grey out dates the route doesn't operate, and let the range shading carry the price signal (e.g. green/amber/red banding). This is Itinera's obvious advantage over JAL.
6. **Type-ahead returns results that don't contain the query.** "Tok" returned *Memanbetsu MMB* and *Vladivostok VVO*, and the region tabs vanished while typing so the user loses the "where am I" anchor.
   *Better:* rank strictly by match quality, label any loose matches ("Nearby", "Other Japan airports"), keep the region/structure header visible, and show a "no exact match" state with the nearest suggestions rather than silently mixing them in.
7. **Validation appears only after pressing a still-enabled Confirm.** "Please select a date." pops up below a calendar with no prior hint, and the same `Confirm` is enabled whether or not a date is chosen.
   *Better:* disable Confirm until the field is valid (with an accessible reason), or validate inline the moment the user interacts; show the requirement in the field's own helper text from the start.
8. **Heading semantics contradict the visual hierarchy.** The 32 px hero headline is a `<p>`; the `<h2>` is the 16 px eyebrow. The English UK site also exposes the trip-type tablist as **"旅程タイプ"**.
   *Better:* make the visual headline the real heading, drop the Japanese label on the en-GB locale (or localise it), and audit headings with a screen reader.
9. **Two competing "go" actions in the hero area.** The hero CTA ("Learn more and book now" / "Find the best flights") and the widget's red **Search** both compete for the same intent, and the search field in the header then adds a third.
   *Better:* one primary action per screen region — let the hero CTA *move focus into* the widget (or scroll to it and highlight the empty field) instead of navigating away.
10. **Airport picker internals are a mixture of controls and generated ids.** Options are `<button role="option">`, the popover carries React `useId` strings (`#:r4:-departure-selector`, `:r5:-dialog`), and no custom `:focus-visible` style was found on the option buttons (the browser default ring was in use).
    *Better:* a real listbox/combobox with `aria-activedescendant` and `option` elements, stable ids, and a designed, high-contrast focus ring on every interactive element — the same ring across the AEM and React halves of the page.

---

## 10. What I could not see (explicit)

- **Mega-menu opening on hover.** I only confirmed **click** to toggle. The single hover attempt left the panel at `visibility: hidden`, which may be a delay, an animation I sampled too early, or a click-only design.
- **Alerts-bar rotation interval.** I saw the message change across screenshots minutes apart but never inside an 8 s window, so the interval is unmeasured.
- **Native `<select>` elements** — there are none; every "dropdown" is a custom Radix/AEM component (`allSelects: 0`).
- **Whether the type-ahead's extra results (Memanbetsu, Vladivostok) are a bug or an intentional fallback.** The matching algorithm is server/JS side and I did not inspect the bundle.
- **The empty grey box in the open-jaw illustration** — could be a failed image load or an intentionally empty slot.
- **The login dialog's contents.** It exists with `aria-label="Login/Join"` (`#WA_ctrl-header-modal-login`) but I did not open it (no login flows were exercised).
- **The "Flight Ticket + Accommodation" sub-tab** exists in the DOM at 0 width; I did not find the viewport at which it appears.
- **Fares, seat maps, results pages, checkout** — out of scope and never entered.
- **Focus-ring styling across the widget** — the Tab-through was cut short by the Akamai 403; only the option button's default ring was sampled.

### Screenshots captured (for reference)

`C:\Users\Sayed\AppData\Local\Temp\opencode\jal\` —
`viewport.png`, `menu-book2.png`, `search-open.png`, `region-modal2.png`, `region-combo.png`, `widget-1.png`, `from-picker.png`, `from-typeahead.png`, `date-picker.png`, `date-range.png`, `date-error.png`, `passenger.png`, `multi-city.png`, `cabin.png`, `footer2.png`, `mobile-top2.png`, `mobile-sheet.png`, `mobile-date.png`.
