# Qatar Airways (Egypt site) — UX teardown for Itinera

**URL studied:** https://www.qatarairways.com/en-eg/homepage.html
**Date:** 11 Dec 2026
**Product:** Qatar Airways, English site for Egypt (currency EGP, origin Cairo)
**Goal:** harvest what Itinera (flights + hotels + day-by-day itineraries) should borrow, and what it must beat.

---

## 0. How this was studied, and what is verified

**Method**

- Live **Brave** browser via the browse MCP (a real, already-open desktop tab), viewport **1430 × 722 CSS px, DPR 2**, page zoom 100%.
- Everything below was read from the live DOM with `getComputedStyle` / `getBoundingClientRect`, or observed by actually opening menus, pickers and dialogs. No HTML-only guessing.
- Widget internals live in the **shadow root of `<app-nbx-explore>`** (Angular + Material). All widget measurements come from inside that shadow root.
- Date picker uses **ng-bootstrap** (`ngb-datepicker`), so its DOM classes are ngb-*; measurements are still from this live build.
- Mobile: **390 × 844** in the OpenChamber browser panel (the browse MCP has no window-resize command and I would not resize the user's Brave window). 375 px could not be forced; see §7.
- Cookie banner: it appeared only in the 390 px panel. I opened **Cookie Preferences** and pressed **Save** (no "Accept all"); verified afterwards that `#onetrust-banner-sdk` is `display:none`. No login, no booking submitted, no personal data typed. Only "Cairo"/"cai" typed into pickers to read results; one validation submit with empty fields (no booking).
- Pace: menus were opened once each, page loaded twice on desktop, once on mobile. No user-agent changes, no reload loops, no CAPTCHA interaction.

**Verified directly (high confidence)**

- All four primary nav menus, the global search dialog, the region/language dialog, the mobile nav drawer.
- The full booking widget: 4 task tabs, 3 trip types, From/To autocomplete (results, filtering, empty state, keyboard), the date range picker (desktop + mobile), Passengers/Class (limits, note panel, mobile sheet), promo code, Avios, validation, focus/escape behaviour.
- Hero, the "Go where it's happening" teaser carousel, the Avios band, "Places we think you'll love" (origin picker, trip-type toggle, price mosaic), footer.
- Type/colour/radius/shadow tokens and a large set of exact pixel values (§4, appendix).

**Not verified (state of the evidence)**

- **No screen reader was run.** ARIA findings are from attributes in the live DOM, not from AT output.
- **Exactly 375 px** was not reached; mobile evidence is 390 px, with the calendar's overflow confirmed by arithmetic (7 × 52 px cells + 48 px padding = 412 px > 390 px).
- Fares themselves: the widget never displays a fare before the results page; the actual results/booking pages were not opened.
- Logged-in state, "Manage booking" retrieval, packages/hotels sub-flows, and the 360° "QVerse" tour (opened by accident, backed out) were not explored.
- Hover rollover of the megamenu image was not triggered by a real mouse-over on a *link* (see §5 flaw 4 — the click target is obstructed); the image stack and its absolute positioning were read from the DOM.
- Alert-bar dismissal persistence, reduced-motion behaviour, and the mobile destination section were not tested.

---

## 1. Header and global navigation

### 1.1 Structure and geometry (desktop)

| Element | Measured value |
|---|---|
| Travel-alert bar | **48 px** tall, white, 4 rotating notices, 24 × 24 close at x = 1270; text 16 px/24 |
| Header bar | **70 px** tall (`#header` fixed, z-index 32); + alert bar = **118 px** total |
| Logo | 155 × 45 px at x = 126, y = 62 |
| oneworld mark | 34 × 34 px, 8 px left margin |
| Content box | container **1192 px** (12 px inner padding) → **1168 px** of content, starting at x = 126 on a 1420 px viewport |
| Primary nav | `Explore / Book / Experience / Privilege Club`, **18 px / 400 / 24 px**, item padding `0 16px 1px`, button `0 8px`, row 61–62 px tall |
| Active page item | burgundy **#5C0931**, 2 px bottom border, no background |
| Secondary nav | Help (plain link), search (icon-only), EN + Egypt flag (59 px wide), Log in \| Sign up at right |
| Login | `href="javascript:void(0)"` → opens a panel, not a page. Not clicked (no login allowed) |

The header **hides on scroll** (`top: -80px` at scrollY 510) and returns at the top; it is fixed, not sticky-in-flow.

Details worth noting:

- Nav labels carry **icons in the megamenu only**, not in the top bar. The top bar is type-only, very quiet, and reads as one line of 18 px text over a photo.
- Language/location is an icon-only control: **flag + "EN"**, with `aria-label="Egypt - English"`. The country is expressed by flag and aria-label, not visible text — compact, but a flag is a weak country cue on its own.
- The logo and oneworld mark sit **left of the nav**, with the nav starting at x = 329 and the utility cluster right-aligned at x = 940–1294.

### 1.2 Megamenu behaviour

- **Click to open; hover does not open.** Verified: hovering `Explore` left the panel `display:none`; clicking opened it instantly.
- Opening is **instantaneous**: panel goes `display:none → block` with **no transition**, no fade, no slide. `transition: all` computes to 0 s on the panel and its items.
- Panel geometry: full-bleed **1420 × 410 px**, top at **y = 114**, white, **1 px #EFF0F1** border, **6 px radius**, **no shadow**, padding `10px 0 0`, z-index 111.
- Content: 1192 px flex row; **24 px** gutters between columns.
- **Escape closes and returns focus to the trigger** (verified). Good.
- **The trigger's `aria-expanded` stays `"false"` while the panel is open**, and the panel carries **`aria-hidden="true"` together with `role="dialog"` and `aria-modal="true"`** — three contradictory signals on a visible menu. Links inside are still tabbable (`tabIndex 0`).
- A 24 × 24 close button sits at 1270, 128 with `aria-label="Close"`.
- The panel is **not** a full-screen overlay: the page below stays visible and undimmed; it reads as a shelf dropped under the header.

### 1.3 Menu contents (information architecture)

**Explore** — three zones:

1. **Our destinations**, a left block with an inline **SVG world map (262.5 × 130 px)** and five pin links (Americas, Europe, Africa, Middle East, Asia and the Pacific). The pins are the *region navigation*, which is unusual and charming; the map is decorative, the pins are the control.
2. **Trending** and **New destinations**, two 324 px columns. Each is a stack of destination names (13 px / 18 px, padding `12px 0 2px`) beside **one 130 × 184 px preview image, radius 5 px**, absolutely positioned at the top of the column and swapped on hover (`imagerollover`). Rows are 32 px apart; the preview spans all four rows, giving a compact list a strong editorial feel.
3. **Visit Qatar** (Qatar Stopover, Experience Qatar, Tours & activities, Transit Tours, Airport Transfers) in a 130 px column.
4. Footer strip: margin-top **99 px**, padding-top **15 px**, 1 px **#E4E4E4** divider, two CTAs — "Step on board virtually. **Explore QVerse**" and "Dreaming of your next trip? **Get inspired**" — 13 px, burgundy #5C0931 links with a 9 × 10 px arrow.

**Book** — 4 columns + a promo card:

| Column | Width | Contents |
|---|---|---|
| Plan your trip | 195 px | Book flights, Hotels, Car rentals, Meet and assist, Travel insurance (each with a 24 px outline icon, 34–35 px row rhythm) |
| Travel information | 195 px | Travel requirements, Our fleet, Our partners, oneworld (32 px row rhythm, no icons) |
| Groups and business travel | 389 px | Beyond Business, Meetings and events, Corporate travel, Group travel, Sports travel (image rollover column) |
| Promo card | 183 × 254 px | Photo + `linear-gradient(rgba(57,21,38,0) 0, #400421 100%)`, white 16 px title "Stopover in Qatar", **white pill CTA 142 × 44, radius 5, #5C0931 text, 13 px/500** |

Footer line: "Stay in the know. Receive our offers. →".

**Experience** — Before you fly (5 items, line icons), At the airport (5), a **130 × 184 px crew photo**, On-board (5: On-board experience, Qsuite, Dining, On-board Wi-Fi, In-flight entertainment), and a "Your preferred seat" card. Footer: "Enjoy a wide range of world-class services. **Complement your journey** →".

**Privilege Club** — Discover (5), Collect (5), a photo panel with "Spend" links, and an "Enjoy exclusive benefits" card with **Join Privilege Club** (button) + **Log in** (link).

Consistency notes: all four panels are the same 410 px sheet; all use 16 px/500 column headings and 13 px links; all end with a 15 px-padded footer over a hairline. But **only Book uses a white pill CTA inside its card**; Experience and Privilege Club use plain text links. The card is the same size, the call to action is not.

### 1.4 Global search dialog

- Panel: full-bleed, y = 116, **410 px** tall, 6 px radius, 1 px #EFF0F1, padding `10px 0 24px`. Instant open, no animation.
- Input: **40 px / 300 / 40 px line-height**, height 47, colour #666, placeholder **"e.g.: New York"**, `aria-label="search"`, **860 px wide**, starting at x = 220, with a thin rule under it.
- Search button: 115 × 46, **1 px #5C0931 border, 4 px radius**, 16 px text, burgundy.
- "Popular searches" label: 13 px / 500, line-height **50 px**.
- Chips: **13 px, #555, 1 px #979797 border, radius 30 px, padding 10 × 18, height 38 px**: Help, Check in online, Manage booking, Destinations.
- **Focus does not move into the field.** After clicking the icon, `document.activeElement` is still the icon link; Tab order goes close → input → Search → Help. Typing immediately after opening does nothing.
- Typing "cai" produced **no suggestions, no recent searches, no result list** — the panel just sits there with the same static chips.
- Escape closes. The panel is announced as a dialog. No focus trap: after the chips, focus would leave the panel. The close control is a 24 px icon.

### 1.5 Language / location dialog

- Panel: y = 116, **1420 × 543 px**, 6 px radius, 1 px #EFF0F1.
- Title "Choose your region": **24 px / 300 / 36 px**, #333, at 126, 135.
- Left rail: continent links 42 px tall, 13 px / **600**, padding `11px 0 11px 22px`, radius 20 px, 10 px apart — Americas, Europe, Africa, Middle East GCC, Asia-Pacific. Below a gap: **International / English** and **العربية-النسخة العالمية** in burgundy.
- Right: a **969 × 434 px scroll box**, 1 px #E4E4E4, **radius 8**, padding 20 px 0, 3-column grid (columns at x = 344, 650, 956).
- Each country entry: **country 13 px / 500 #555, letter-spacing 0.35 px**, then the **language name in its own language 16 px / 500 #333** ("Español", "Português", "Deutsch"). Argentina / Brasil / Canada share the row pattern.
- **The native Windows scrollbar is not styled** — 17 px of grey chrome inside an otherwise refined panel (measured `offsetWidth - clientWidth = 17`).
- **The current selection is not marked** anywhere in the rail or grid (Egypt/English is the active locale).
- Rail items are plain links, not `aria-current`; no arrow-key navigation; the dialog is a dropdown, not a modal.

---

## 2. The booking widget

The whole widget is an Angular app in a shadow root. At 1430 px:

- Card `.booking-wrapper`: **1161 × 283 px**, x = 130, y = 525, **radius 16**, `box-shadow: 0 4px 12px rgba(0,0,0,.1)`, margin-top 40 px (overlaps the hero by ~51 px).
- Tab strip: **56 px** tall, background **#F2F3FA**, radius `16px 16px 0 0`.
- Tab: `display:flex`, gap **10 px** (icon + label), padding `14.4px 8px 12.8px`, **16 px / 400**, line-height 22.
- Active tab: **white background**, text **#8E2157**, radius `16px 0 0`. Inactive tabs are transparent on the #F2F3FA strip; **tabs have no dividers and unequal widths** (264 / 324 / 311 / 262), sized to content.
- The active tab visually **merges into the card** (white on white) — a "folder tab" effect that makes the task obvious without a progress bar.
- Icons: plane, ticket, calendar-check, map-pin, ~24 px outline, at 10 px gap.

### 2.1 Trip type

- `role=radiogroup`, flex, **gap 24 px**; each radio is a 24 px Material accent control, label 16 px / 22, colour rgba(0,0,0,.87).
- Selected radio fill is **indigo #3A35AF**, not the brand burgundy. (Same indigo is used for calendar selection; CTAs are #8E2157. Two accents coexist.)
- Multi-city reveals **segment rows**: each row is the same 48 px bordered bar with From / swap / To / Departure, plus **"+ Add a flight"** as a burgundy text link. Segment 2 is **narrower than segment 1** (ends at x = 1016 vs 1266), producing a ragged right edge. Passengers/Class appears only on segment 1.

### 2.2 The combined field bar

One bordered surface holds five controls (this is the strongest structural idea on the page):

| Part | Size | Notes |
|---|---|---|
| Whole bar | **1111 × 48 px**, 1 px **#DBDEE8**, radius 8 | From 155→439, swap 439→473, To 473→757, dates 767→1010, pax 1020→1266 |
| From / To | **284 px** each | floating label "From"/"To" 16 px rgba(0,0,0,.54), value 16 px #1F212B |
| Swap | 34 px slot, 24 × 24 button, radius 8 | sits between the two fields |
| Dates | 2 × 121 px | small label above value (label ~12 px after Material transform, value 16 px) |
| Passengers / Class | 246 px, chevron at right | 244 px filled field, radius 4 px 4 px 0 0 |
| Search button | **231 × 58**, radius **32**, #8E2157, 16 px/500 | to the right, below the bar |
| Promo link | 16 px / 500, black, at 856, 743 | becomes an **input 183 px wide, placeholder "Enter promo code"**, with a 2 px dark focus border |
| Avios | Material checkbox, 40 px touch target | burgundy when checked; **promo code control disappears** when Avios is on (award bookings can't take a promo) |
| Validation | group-level, see §2.6 | |

Field height 48 px, no visible field boundaries other than the bar's 1 px #DBDEE8 border and vertical dividers.

### 2.3 From/To autocomplete

- Opens **on focus, with the caret empty** — a full list appears, which is why the first thing a user sees is 51 alphabetised airports, not "type to search".
- Panel: **492 × 376 px**, x = 156, radius **8 px**, Material elevation shadow `0 5px 5px -3px rgba(0,0,0,.2), 0 8px 10px 1px rgba(0,0,0,.14), 0 3px 14px 2px rgba(0,0,0,.12)`, max-height 376.
- It is **wider than the 284 px field** — deliberate: room for two lines of text plus a code.
- Layout: group label **"Near you"** (48 px row), then one option for **Cairo, Egypt / Cairo International Airport / CAI**, highlighted by default. Then "All airports" (48 px label) and the alphabetical list.
- Option row: **64 px** tall, padding `0 16px`, hover/active background `rgba(0,0,0,.104)`, **radius 8 on the active row**.
  - Mode icon 25 × 24 at left (plane; **train for "A Coruña Railway Station"** — rail stations are first-class in the dataset).
  - City + country: **16 px / 500**, one line ("Cairo, Egypt").
  - Airport name: **14 px #4A525D** ("Cairo International Airport").
  - IATA code right-aligned, 16 px ("CAI"), at x = 589.
- Filtering: typing "cai" matches and **highlights the matched substring in burgundy** (Cairo, Caicos). Results: Cairo (CAI), Cairns (CNS), Cockburn Town/Providenciales (PLS), Maracaibo (MAR), South Caicos (XSC) — 5 options, panel shrinks to 334 px.
- Empty state: a **single 76 px option** "**Airport/City not found**" + "Please check that the city or airport name was entered correctly, then select it from the list." (helper 12–13 px). Honest and actionable.
- Selected value format: **"Cairns CNS"** (city, space, code) — while the option itself reads "Cairns (CNS), Australia". **The formatting changes between list and field.**
- ARIA is genuinely good: `role=combobox` (implicit), `aria-expanded`, `aria-controls`, `aria-autocomplete=list`, and a correctly updating **`aria-activedescendant`** while arrowing (`mat-option-1145` → "Accra (ACC), Ghana").
- `spellcheck=true` on the field, so typed queries get red squiggles.

Data issues found in results: **"Turks and Caicos Islands, United States of America"** (a British Overseas Territory), and "cai" matching "Maracaibo" (M-a-r-a-**c-a-i**-bo) as if it were a city prefix match.

### 2.4 Date range picker

- Opens from either date field; one dialog covers both dates.
- Panel: **850 × 569 px** at x = 347, radius 8, border **1 px rgba(0,0,0,.176)**, shadow `0 2px 4px 2px rgba(31,33,43,.08)`, padding `24px 24px 0`.
- Top rail: **Dec Jan Feb … Nov** buttons, 16 px (active weight 500, black underline), 32 px wide, **48 px pitch**, with ‹ › at each end. This is a month *jump*, not a month label.
- Two months side by side, each with an underlined **"December 2026" / "January 2027"** heading. **Month widths differ: 372 px vs 388 px**, so the two column grids drift by 16 px.
- Weekday row: 14 px, cell **52 × 48 px**. Day cells: **52 × 48**, number 16 px.
- Selection: start **11 Dec** and end **18 Dec** solid **#3A35AF** with white text and a small radius; in-between days **#F2F3FA**; everything else plain. Today's cell has class `ngb-dp-today`.
- Past days (1–10 Dec) are **#8395A7**.
- **No fares anywhere in the picker.** No cheapest-day hints, no price band, no "from" amounts. A travel site's date picker that cannot answer "when is it cheaper?" is a content hole, not a styling one.
- Footer: "**My dates are flexible**" Material checkbox (40 px target), then **Clear all** (105 × 48, white, 1 px #8E2157, radius **100**) and **Continue** (120 × 48, filled #8E2157, radius 100, padding 1 px 6). The two CTAs are **different widths**, which looks accidental.
- Keyboard: arrow keys move the focused day (22 → 23) while selection is unchanged; **Escape closes and returns focus to the date input**; the date input has a screen-reader hint ("Enter date in DD MMM YYYY…, press Down Arrow or Alt+Down Arrow to open the calendar").
- ARIA on days: `aria-selected="true"` only on the start date; **the end date reports `aria-selected="false"`**, and in-range days carry no "in range" state. Cells have no full-date aria-label; the row is exposed as "Mon: 11 | Tue: 12…".
- Clicking a new day **discards the existing range** and starts over, without warning. The visible field updates immediately, but the value only commits on **Continue** (Escape reverts).

**Mobile (390 px):** the picker becomes a full-screen "Travel Dates" sheet with a close X, but:

- Day cells stay **52 px** wide: 7 × 52 + 48 px padding = **412 px inside a 390 px sheet**, so the **Sunday column is clipped** (weekday "Sun" truncated, 6/13/20/27 cut at the right edge).
- Two months stack, but **"January 2027" floats in a ~300 px blank gap** after December instead of following it.
- **Two scrollbars**: an inner 17 px native scrollbar plus the page scrollbar; body scroll is not locked.
- The chat FAB overlaps the footer area near "My dates are flexible".
- One capture showed **11, 18 and 22 all filled**, with 11–18 still shaded — a range plus a third selected day. On desktop the same action cleared the range, so this may be state carry-over; flagged as **needs reproduction**, not asserted as a bug.

### 2.5 Passengers / Class

- Desktop popover: **335 × 526 px** at (931, 176), padding 24, radius 8, **1 px #DBDEE8**, shadow `0 8px 16px rgba(31,33,43,.08)`.
- Heading 16 px/500 + 1 px divider. Rows 64 px apart:

| Row | Label | Helper | Control |
|---|---|---|---|
| Adults | 16 px | "12+ years" 12 px grey | − 32 × 32 / value / + 32 × 32, **radius 8**, border 1 px #9099A2 (disabled #DBDEE8) |
| Child | 16 px | "2-11 years" | same + **20 px burgundy info dot** |
| Infant | 16 px | "Under 2 years" | same + info dot |
| Class | 16 px/500 heading | — | radios "Economy" / "Premium (Business/First)"; selected dot indigo #3A35AF |

- Steppers: **max 9 adults**; at 9 the **+ becomes disabled** (and child/infant + too, since the total is capped). **No message explains the cap.**
- Info dot opens an **inline note panel inside the popover**: background **#F2F3FA**, padding 12, 285 px wide, heading "Note", body **12 px**, close ×. Text: "Children between 2-5 years should be accompanied by an adult over 16 years of age when travelling." The panel **pushes the content down** (popover 526 → **652 px**) so **Confirm moves to y = 773**, below a 722 px viewport. It is reachable by scrolling, but the primary action leaves the screen while reading help.
- **Escape does not close this popover** (observed once; clicking outside does).
- Confirm: **285 × 58**, radius 32, #8E2157, 16 px/500.
- Screen-reader hint in the DOM is procedural rather than explanatory: "…Use only tab key to navigate between increase and decrease buttons."
- Mobile: the popover becomes a **bottom sheet** (full width, radius 20 top corners, dimmed backdrop), header "Passenger / Class" + X, same rows, **Confirm full-width 342 × 58** at the bottom. **The "Need help? Let's chat" bubble sits on top of the Premium (Business/First) option and its radio.**

### 2.6 Validation, promo, Avios

- Submitting with empty From/To (no booking): the **whole From/To bar turns 1 px #CC4726**, and a two-line error block appears under it (16 px, #CC4726, bullet dots, margin-top −12 px):
  - "Please enter a departure airport."
  - "Please enter a destination airport."
- **Focus stays on the Search button.** Errors are plain divs — **no `role=alert`, no `aria-live`, no `aria-invalid` on the inputs**.
- Promo: link becomes a bare 183 px input, no Apply button, no "where do I find this" helper; it is applied implicitly on search.
- Avios: checking it **removes the promo control** and changes nothing else visibly — no explanation that award pricing needs a login or that taxes still apply.

### 2.7 Other task tabs

- **Stopover / Packages**: a nested tab row (underline indicator, 13 px): *Qatar stopover / Flights + Hotel / Hotels*; a lead line ("…starting from **USD 14 pp** at 4-star and 5-star hotels"); the ordinary trip type + fields; then two package-only controls: "When would you like to add a stop in Doha?" (Departure / Return radios) and "How many days would you like to stay in Qatar?" (stepper). Card grows to ~420 px.
- **Manage / Check in**: nested tabs *Manage booking / Check in / Buy add-ons*; two inputs in one bordered bar, **placeholders only** ("Booking reference", "Last name"), and a **Retrieve booking** pill. Inconsistent with the floating labels in Book a flight.
- **Flight status**: nested tabs *By route / By flight number*; From, To, a date select ("11 December"), Search.
- **Mobile** turns the four tabs into **full-width accordion rows (56 px, chevron)**: Book a flight (open), Qatar stopover, Travel packages, Manage / Check in, with Flight status below the fold. Note the mobile IA shifts from "Stopover / Packages" (one tab) to **two separate rows** ("Qatar stopover", "Travel packages") whose difference is not explained.

---

## 3. Other home sections

### 3.1 Hero

| Item | Desktop | Mobile (390) |
|---|---|---|
| Height | **576 px** (0–576), fixed photo, burgundy #5C0931 underlay | full-bleed, ends ≈ 505 px |
| H1 | **48 px / 300 / 56 px**, Jotia, white, 1168 px wide, wraps to 2 lines | **36 px / 300 / 48 px**, margin-top 24, 4 lines |
| Sub | 16 px / 400 / 24, white | same |
| CTA | white pill **140 × 58**, radius **64**, padding 16 × 32, text **#5C0931 16 px/400** | same, below the text |
| Partner logo | Mastercard at bottom right (≈1213–1329) | hidden/off-canvas |
| Extra | — | **vertical "Feedback" tab** (burgundy, right edge, overlaps the photo); title "Save up to 12%*…" |

Copy is a **credit-card promotion**, not a route or a destination: the first screen answers "what discount" before "where can I go". The asterisk has no visible footnote in the hero.

### 3.2 "Go where it's happening" (teaser carousel)

- Section: 421 px tall, 64 px above the next section.
- H2: **36 px / 100 / 48 px**, #1F212B — an extremely light weight at a large size; distinctive, low-ink, and the site's signature.
- **Slick carousel** of 5 cards, **272 × 320 px**, gap **24 px** (pitch 296), **radius 20**, white, no shadow.
- Image 272 × 169, radius `20 20 0 0`, object-fit cover.
- Card title: **36 px / 100 / 48 px** (same as the section heading) — "Where will you go next?", "Plan your journey to Philadelphia", "Visit Qatar with your way", "Experience our First class in 360°", "Save on flights".
- Footer row: 1 px divider, link **16 px / 500** with a chevron pushed right ("Explore destinations", "Book now", "plan your winter trip", "Take a virtual tour").
- A 40 px white circular next button floats outside the track at the right (x = 1294), half over the last card.
- The 4th card is cut by the viewport at 1420 px, which is a deliberate "there's more" cue.
- Copy case is inconsistent ("plan your winter trip" lowercase vs "Book now").
- This carousel is where the *only* cabin/first-class content lives ("Experience our First class in 360°") — there is **no dedicated Economy / Premium / Qsuite showcase** on this locale's homepage.

### 3.3 Avios band

- 344 px tall, full-bleed photo, dark gradient from the left, white text.
- H2 36 px / 100; body 18 px; **"Log in to book now"** burgundy pill.
- A single, well-focused value proposition: pay cash + Avios.

### 3.4 "Places we think you'll love" (destination/price explorer)

- Section 1274 px tall after lazy load; H2 36/100/48.
- Controls row:
  - **From**: "Cairo CAI" in an underlined text input with a **pencil icon** (edit affordance) — the departure-city selector.
  - In its dropdown: **Airports / Rail Stations / Bus Stations** tabs, 13 px, **pill radius 20, padding 4 × 20**, active = burgundy fill/white text. (Hidden at rest; only visible when the picker opens.)
  - **Return / One way** as two outlined pill buttons, 14 px, 100 × 44.
  - **Class** selector: 207 × 48, floating label inside a bordered rounded box.
- Card mosaic (radius **20**, 344 px tall): one **560 px** wide hero card (Doha) + **272 px** cards (Montreal, Bali), then a second row of 272s and a 560 (Toronto) — mixed sizes give an editorial hierarchy without a grid that shifts.
- Card content over a bottom gradient: city **24 px light**, dates **12–13 px** ("24 Dec 2026 - 27 Dec 2026"), price line "**Economy from EGP 31238**" with the amount bolder, right-aligned on the wide card.
- Two CTAs per card on hover: **Book now** (56 px tall) and **Discover** (36 px), white 16 px/500, full card width.
- Each destination carries its **own concrete date window** (Doha 24–27 Dec, Montreal 3–6 May 2027) — this is effectively a "here's a trip, priced" module, not a generic "explore" grid.
- Price formatting is raw: **no thousands separators** ("EGP 31238"), **no per-person/return qualifier**, dates with a hyphen instead of an en dash.

### 3.5 Footer

- White, 607 px tall, 6 columns of **185 px** each (pitch 185) starting at x = 126: Qatar Airways / Group companies / Business solutions / Business partners / Help, plus a right block with partner marks (THEQA?) and **"Let's stay connected"** social icons (36 px circles).
- Links **14 px #4A525D**, line height 28, no underlines.
- Awards row: 4 SkyTrax badges (image + 2-line label) at y ≈ 477.
- Bottom bar: 1 px divider, then **12 px underlined** links: Cookie policy · Legal · Privacy · Accessibility · Combating human trafficking · Sitemap · **Cookie Consent**, right-aligned "Qatar Airways. All rights reserved".
- **No newsletter module.** I searched the whole rendered page text for "newsletter"/"subscribe": absent. The only "stay in touch" affordance is a social icon row.

---

## 4. Spacing and typography system

### 4.1 Grid and rhythm (desktop 1430)

| Token | Value |
|---|---|
| Content container | **1192 px** outer (12 px padding) → **1168 px** inner; left edge at x = 126 |
| Gutter | **24 px** |
| Section vertical gap | **64 px** (section boundaries: 1233 → 1297 → 1705) |
| Card gap | 24 px (pitch 296 for 272 px cards) |
| Widget inner padding | 24 px (581 → 605 → 654 → 726 → 808) |
| Menu panel top | 114 px (below 118 px header), content starts 125 (10 px padding) |
| Card padding (promo) | 24 px sides, 25 px top |
| Footer column pitch | 185 px |

Bootstrap-ish 12-col (`col-sm-4`, `col-sm-8`, `col-lg-2`) with negative `ml-lg-*` nudges of 4/8/24 px in the megamenu.

### 4.2 Type scale

| Role | Size / weight / line-height | Face |
|---|---|---|
| Hero H1 | **48 / 300 / 56** (36 / 300 / 48 mobile) | **Jotia** (display) |
| Section H2 | **36 / 100 / 48** | Graphik |
| Card title | **36 / 100 / 48** | Graphik |
| Panel H4 (Passengers, Class) | 16 / 500 | Graphik |
| Primary nav | **18 / 400 / 24** | Graphik |
| Body | **16 / 400 / 24** | Graphik |
| Field value / option city | 16 / 400–500 / 22 | Graphik |
| Menu link | **13 / 400 / 18** | Graphik |
| Eyebrow / group label / chip | 13 / 500–600 | Graphik |
| Footer link | 14 / 400 | Graphik |
| Helper / secondary | 12–14 / 400, #4A525D | Graphik |
| Error | 16 / 400 | Graphik |

Two families: **Jotia** for the hero only, **Graphik** for everything else. The 100-weight 36 px headings are the page's visual signature; at that size they stay legible but lose hierarchy against 300-weight card copy.

### 4.3 Colour tokens (measured)

| Token | Hex | Use |
|---|---|---|
| Brand burgundy | **#5C0931** | Logo-area accents, hero underlay, menu CTA text, search outline |
| CTA / active | **#8E2157** | Search flights, tabs, Continue, Avios checked |
| Selection indigo | **#3A35AF** | Radios, selected/among-range dates |
| Range tint | **#F2F3FA** | In-range days, tab strip, note panel |
| Ink | **#1F212B** | Primary text |
| Secondary | **#4A525D** | Airport names, footer links |
| Muted label | rgba(0,0,0,.54) | Floating labels |
| Border strong | **#DBDEE8** | Field bar, popover border |
| Hairline | **#EFF0F1**, **#E4E4E4** | Panels, footer dividers |
| Error | **#CC4726** | Validation |
| Disabled | **#8395A7** | Past dates |

### 4.4 Radii and shadows

- Radii: **6** (megamenu), **8** (inputs, popovers, result panel), **16** (booking card), **20** (content cards, mobile sheet), **32** (search button), **64** (hero pill), **100** (date footer pills), **4/5** (small buttons, menu card).
- Shadows: card `0 4px 12px rgba(0,0,0,.1)`; popover `0 8px 16px rgba(31,33,43,.08)`; date picker `0 2px 4px 2px rgba(31,33,43,.08)`; autocomplete Material elevation (3 layers); megamenu **none**.

---

## 5. Accessibility

**Working**

- Skip link present in DOM ("Skip to content"), off-screen at x = −10000.
- Tabs use `role="tab"`/`aria-selected` with **roving tabindex and automatic arrow-key activation** (ArrowRight on "Book a flight" selected "Stopover / Packages").
- Combobox is the best-implemented control: expanded/controls/autocomplete/activedescendant all correct, options have readable names like "Accra (ACC), Ghana".
- Escape closes the megamenu (focus returns to trigger) and the date picker (focus returns to the date input).
- Date input carries an off-screen format hint and keyboard instructions.
- Error text contrast #CC4726 passes (4.67:1); brand text 13.6:1 and 8.4:1.
- Form controls have programmatic labels; the passenger panel has headings and a labelled close ("Close Info", "Close search", "Close the travel alerts bar").

**Broken or risky**

| Issue | Evidence |
|---|---|
| Megamenu is invisible to AT | Visible panel (`display:block`, 410 px) with **`aria-hidden="true"`**, `role="dialog"`, `aria-modal="true"`, while the trigger's **`aria-expanded="false"`** |
| Validation not announced | No `role=alert`/`aria-live`, no `aria-invalid`; focus stays on Search after failure |
| Date range semantics | End date `aria-selected="false"`; no range state; day cells lack month/year context |
| Focus visibility | No custom focus style; nav items fall back to the UA ring (2 px #6181BA). Date cells move focus with no visible ring on the cell itself |
| Non-text contrast | Field bar border **#DBDEE8 = 1.34:1** on white (WCAG 1.4.11 wants 3:1); chip border #979797 = 2.92:1 |
| Range tint barely perceptible | **#F2F3FA on white = 1.11:1** |
| Disabled dates | #8395A7 on white = **3.08:1** (below 4.5 for text) |
| Touch targets | Stepper buttons **32 × 32**, close icons **24 × 24**, search icon 36 × 63 (below the 44 px comfort target) |
| Search overlay | No autofocus, no focus trap, no suggestions; announced as a dialog |
| Unnamed links | The oneworld header link has **no accessible name** (`link [cursor=pointer]` with no label); the search icon's name is the class-derived "searchIcon" |
| Escape inconsistency | Closes the megamenu and date picker, **not** the passenger popover |
| Mobile obstruction | Chat FAB covers the Premium class radio in the passenger sheet; Feedback tab covers hero edge |

---

## 6. (A) 15 details worth adopting

1. **The single combined query bar** — From │ swap │ To │ dates │ passengers in one 48 px bordered surface with internal dividers, plus the CTA outside it. *Why:* a traveller reads and corrects one object ("my search") instead of five separate inputs, and the whole bar can carry one error state.
2. **Active tab as a white folder tab that merges into the card.** Inactive tabs sit on #F2F3FA; the active one is white with a burgundy label and inherits the card's radius. *Why:* the current task is unmistakable without colour shouting, and the card feels physically connected to its tab.
3. **Nested mode tabs inside each task** (Manage booking / Check in / Buy add-ons; By route / By flight number). *Why:* it keeps the primary nav to four verbs while still exposing the real breadth of the tool; a first-time traveller can see "check in" exists without leaving the booking surface.
4. **"Near you" in the origin picker.** A locale-derived local airport is grouped first and pre-highlighted. *Why:* it answers the most common intent in one keystroke (typing nothing) and removes a whole search step for the majority of users.
5. **A rich result row: city+country (16/500), airport (14 #4A525D), right-aligned IATA, mode icon.** Train stations appear with a train icon alongside airports. *Why:* three levels of disambiguation — city, airport, code — plus transport mode, so "Cairo" vs "Cairo International" vs "CAI" stops being a guess. Itinera can reuse it for stations/ports.
6. **Matched-substring highlighting inside results.** Typing "cai" colours "Cai" in burgundy inside "Cairo". *Why:* it explains *why* a strange result (Caicos) is in the list, which is the difference between trust and "the search is broken".
7. **An empty state that lives inside the listbox with actionable copy**, not a toast: "Airport/City not found — check spelling, then select it from the list." *Why:* the failure explains the required interaction (choose from the list) and stays exactly where the user is looking.
8. **One dialog for both dates, with a month rail, two months, and explicit Clear all / Continue.** *Why:* return dates are a range decision, not two independent fields; the rail makes a distant month one click away, and Continue makes the commit explicit.
9. **Inline "Note" disclosure for passenger rules** (background #F2F3FA, 12 px, dismissible), attached to the category it governs. *Why:* age/escort rules are conditional; showing them in place, only when asked, beats a wall of fine print or a hover tooltip that touch users cannot open.
10. **Passenger steppers with the rule printed under each category** ("12+ years", "2-11 years", "Under 2") and info dots only where rules exist. *Why:* it prevents the classic infant/child mis-selection before it happens, without a help centre link.
11. **Group-level validation that paints the whole query bar and names both problems in plain sentences.** *Why:* one glance at the bar tells you *where*, and the two lines tell you *what*; no per-field red confetti.
12. **A megamenu with an editorial preview image per column that swaps with the hovered destination.** *Why:* eight destination names cost 32 px each; one 130 × 184 image makes the column feel like a magazine spread and lets a destination sell itself.
13. **Region/language dialog with a continent rail and country entries showing the language endonym at 16 px.** *Why:* people find their country by continent fast, and "Español / Português / Deutsch" is recognisable even if you cannot read the page's current language. It also lets one country expose several languages.
14. **A priced destination mosaic with per-trip date windows** ("24 Dec – 27 Dec", "Economy from EGP 31,238"). *Why:* it converts browse intent into a concrete, comparable trip; a price without dates is not actionable, and dates without a price are not a decision.
15. **Mobile: tabs become a 56 px accordion with chevrons, and pickers become bottom sheets.** *Why:* horizontal tabs are the first thing to break at 390 px; stacking them keeps labels readable and avoids a scroll-jacked tab strip. Bottom sheets put controls under the thumb and keep the page context visible behind a scrim.

Bonus, cheap: the **48 px travel-alert bar with a 24 px dismiss** and the **footer "Cookie Consent"** re-entry point. Both are small, and both respect the user.

## 6. (B) 10 flaws, and how a better product solves them

1. **The fixed header swallows the widget's tab bar.** After scrolling, the 70 px fixed header sits over the tab row; a click near the top of the widget lands on "Experience" in the nav instead of a tab (reproduced). *Fix:* give the widget a scroll anchor and `scroll-margin-top: 88px`, or make the widget sticky with its own compact header; never let two fixed layers overlap interactive controls.
2. **The megamenu is inaccessible and its preview image steals clicks.** Visible panel marked `aria-hidden="true"`, trigger `aria-expanded="false"`, `aria-modal="true"` on a non-modal shelf. Worse, the 130 × 184 preview image of the *active* destination overlaps the next rows: `elementFromPoint` at the centre of "Kuwait" resolves to **Doha's link** — clicking the middle of a row can send you to the wrong city. *Fix:* correct the ARIA state machine (expanded on open, `aria-hidden` removed, no `aria-modal`), and set `pointer-events:none` on preview imagery; make the whole row the hit target.
3. **Global search is a dead end.** No autofocus (typing after clicking does nothing), no suggestions, no recents, no destination results; the "popular" chips are site sections (Help, Check in online), not places. A 40 px input with only a placeholder and no label. *Fix:* focus the field on open, label it visually, and return three ranked groups — destinations, pages, help — with recent searches; the chips should be places ("Doha", "Istanbul") for a travel site.
4. **The date picker cannot answer the only question a date picker is for.** No fares, no cheapest-day hints, no month-level price summary; "flexible dates" is a checkbox with no explanation. On mobile it is also broken: 52 px cells overflow a 390 px sheet (Sunday clipped), January floats in a blank gap, two scrollbars compete, and the in-range tint is 1.11:1. Put a fare under each day (or a weekly cheapest strip), make cells fluid (`minmax(0,1fr)`), one month per screen on mobile, lock body scroll, and darken the range to at least 3:1 against white.
5. **Passenger rules open a panel that hides the primary action.** The Child note grows the popover to 652 px and pushes Confirm to y = 773 in a 722 px viewport; Escape does not close the popover; the 9-passenger cap is silent. *Fix:* cap the popover height and scroll its body with the Confirm button pinned, close on Escape, and when the cap is reached replace the "+" with a short reason ("Maximum 9 travellers per booking — split into two bookings").
6. **Prices are printed as raw integers and explained nowhere.** "EGP 31238" (no separators), no "per person", no "return", no taxes; date ranges use a hyphen. *Fix:* format per locale (`EGP 31,238`), state the basis in the same line ("per person, return, incl. taxes"), and use an en dash; on the destination cards, show the total only if it is the total.
7. **Two pickers for the same idea, three pill radii, two accents.** The booking From field and the destination-section From field are different components (icons and "Near you" in one, a pencil and no icons in the other); the same page uses #8E2157 for CTAs and #3A35AF for selection; buttons are radius 32, 64 and 100. *Fix:* one origin picker component, one primary accent for actions, and a two-step radius scale (8 for inputs, full for pills) — the indigo could survive only as a documented "selection" token.
8. **Validation is invisible to assistive tech and far from the fields.** Errors are plain divs with no `role=alert`, no `aria-invalid`, and focus stays on Search. On mobile the summary sits below the whole bar. *Fix:* mark each field `aria-invalid`, focus the first invalid field, announce the summary in a live region, and keep the message directly under the control it describes.
9. **Mobile has obstructions the desktop never sees.** The chat FAB covers the Premium class radio inside the passenger sheet and overlaps the From/To bar; the Feedback tab covers the hero; the date sheet clips Sunday; the nav drawer mixes a full-bleed Search row with 16 px-inset rows; "Main Menu" appears inside an accordion that never left the main menu. *Fix:* a fixed safe area for floating helpers (or hide the FAB while a sheet is open), consistent drawer insets, and a real drill-in/back model.
10. **The homepage sells a discount instead of a trip, and then offers no way to stay in touch.** The hero is a Mastercard percentage with an asterisk and no visible footnote; there is no Economy/Premium/Qsuite showcase on this locale and **no newsletter** anywhere (searched the rendered page). *Fix:* keep one campaign slot, but make the hero answer "where/when/how much" for a real route; add a proper cabin-comparison module (what you get, seat pitch, baggage) and a newsletter capture with a stated cadence — the footer's social icons are not a relationship.

---

## 7. Notes for Itinera, and caveats

- The strongest transferable idea is **task-first tabs + one combined query surface**: four verbs (book, package, manage, status), each with nested modes, all sharing one visual language. Itinera's "flights / hotels / itineraries" maps cleanly onto that, provided each mode keeps a single obvious primary action.
- The weakest theme is **disclosure without state**: menus that say they are closed while open, a cap with no explanation, help that displaces the CTA, a search with no results, prices without basis. Itinera's advantage should be *state honesty* — every disclosure keeps its trigger visible, announces itself, and never hides the next action.
- Mobile at 390 px needs different geometry, not different CSS values: fluid calendar cells, sheets with locked body scroll, a safe area for the assistant FAB.
- 375 px: not tested exactly. The calendar overflow arithmetic (412 px of content in a 390 px sheet) means 375 px is strictly worse by 37 px; every other mobile observation is at 390 px, which uses the same mobile breakpoint.

**Artifacts:** five screenshots were saved by the OpenChamber browser panel under `.openchamber/screenshots/` (`qatar-mobile-consent`, `qatar-mobile-cookie-prefs`, `qatar-mobile-top`, `qatar-mobile-datepicker3`, `qatar-mobile-calendar3`). They are tool artifacts, not part of this report.