# Singapore Airlines UK — live UX teardown

**Subject:** `https://www.singaporeair.com/en_UK/gb/home/` (United Kingdom · English, desktop locale)
**Purpose:** inform **Itinera** — flights + hotels + day-by-day itineraries with budgets, a 10-minute seat hold at checkout, My bookings, and a travel blog.
**Date of study:** 11 Dec 2026
**Method:** live Brave browser driven through the OpenChamber **browse MCP** (real page, real DOM). All colours, sizes, radii, shadows and transitions below were read from `getComputedStyle` on the live page; open/close behaviour was observed by real mouse and keyboard input; the 375 px layout was produced with a viewport override. No login, no booking, no personal data entered, no consent banner accepted (the cookie lightbox was left untouched; two blocked tracker requests are Brave Shields, not site errors).

### How to read the evidence tags

| Tag | Meaning |
|---|---|
| **[LIVE]** | Measured or observed on the live page in this session, with the value quoted. |
| **[LIVE-flow]** | Behaviour observed by driving the live page (open, close, keyboard, validation). |
| **[UNVERIFIED]** | Not verifiable this session — either blocked, not attempted by design, or automation-dependent. Listed in §7. |

Anything in a code span is a value that came out of `getComputedStyle` or a class attribute on the live DOM.

---

## 1. Header and global navigation

### 1.1 Header shell **[LIVE]**

| Property | Value |
|---|---|
| Header height | `81px` (`.dwc--SiaHeader__HeaderMain`) |
| Background | `#00266B` (Singapore Airlines navy) — `rgb(0, 38, 107)` |
| Inner container | `max-width: 1080px`, `margin: 0 auto`, `padding: 0 10px` |
| Logo block | `150 × 81px` at `x = 168` on a 1415 px document |
| Body base | `14px / 400`, colour `#222222` (`rgb(34,34,34)`), page background `#F7F7F7` |

Container math checks out: `(1415 − 1080) / 2 = 167.5`, matching the measured `x = 168` for every section wrapper. **The whole site is a single centred 1080 px column**, with only two exceptions: the hero and the full-bleed section backgrounds (`.static-highlights-section`, `max-width: 1430px`) which stretch edge to edge.

### 1.2 Main nav **[LIVE]**

Five items: `Plan travel`, `Flying with us`, `Travel info`, `PPS Club & KrisFlyer`, `Corporate`.

```
font-family: proxima-nova, "Open Sans", Arial, Helvetica, sans-serif
font-size: 13px   font-weight: 400   line-height: 15.6px
text-transform: uppercase   letter-spacing: 1px
colour: #FFFFFF   padding: 30px 0 24px   margin-right: 18px   height: 70px
```

Each item is a real `<a href="/en_UK/gb/plan-travel/">` with `aria-label` — so the nav works without JavaScript and is crawlable. That is a deliberate, correct choice worth copying.

The top utility strip (right side) uses a **smaller, tighter scale**: `Help`, `Feedback` are `proxima-nova 11px / 500`, `letter-spacing: 1.5px`, uppercase, white. `CHAT` is a `<button>` with `aria-label="Chat with KrisBot"`. Then the locale button `United Kingdom · English` (206 × 26) and `Log in` / `Sign Up`.

### 1.3 Mega-menu opening behaviour **[LIVE-flow]**

The panel is a **full-width white sheet** anchored under the header, not a floating card:

| Layer | Values |
|---|---|
| Dim overlay `.dwc--SiaHeader__SubNav__Root` | `position: absolute; top: 80px; z-index: 8; background-color: rgba(0,0,0,0.5); transition: 0.3s linear` |
| Sheet `.dwc--SiaHeader__SubNav__Content` | `background: #FFFFFF`, full viewport width, `padding: 0 10px 30px`, height ≈ `543px` for a 4-column menu |
| Inner grid `.dwc--SiaHeader__SubNav__Div` | `display: grid; grid-template-columns: 262.805px ×4; column-gap: 9.6px; row-gap: 28.8px; padding-top: 20px; max-width: 1080px` |

The `9.6px` / `28.8px` gaps are `0.6rem` / `1.8rem` against a 16 px root — the design system is rem-based on a 16 px base.

Nav-link colour transition: `transition: color 0.4s`. Sub-menu links also carry `transition: color 0.4s` and hover to **gold `#FF9F00`** (`rgb(255, 159, 0)`), confirmed from the live stylesheet rule `._hfc .dwc--SubNav__Link a:hover { color: rgb(255, 159, 0); }`.

**Which items actually open a panel** **[LIVE-flow]**: only **`Plan travel`** and **`Flying with us`** produced a mega-panel. `Travel info`, `PPS Club & KrisFlyer` and `Corporate` showed no panel on hover or on entry from either above or beside the item. Marked partly **[UNVERIFIED]** in §7, because the panel-open trigger behaved inconsistently under automation (see §7).

### 1.4 Mega-menu contents and grouping **[LIVE]**

`Plan travel` (4 columns, `262.8px` each):

1. **Promotions** — Promotions, KrisFlyer Promotions, Registered Customers, Student Privileges, Hotels, *More Promotions*
2. **Destinations** — Latest fares, Explore our destinations, Auckland, Singapore, *More Destinations*
3. **Privileges** — Kris+ privileges, Free Singapore Tour, Travel insurance, First Class Concierge, *Your booking*, Fare types, Secure My Fare, Cabin upgrades, Search flights, *More Your booking*
4. **Popular flights** — United Kingdom to Singapore/Sydney/Malé/Bangkok, *More Popular flights*, Intercity transfers, Rail&Fly, *Partner airlines*, Scoot, Air India, Air New Zealand, All Nippon Airways, *More Partner airlines*

`Flying with us`: **Our Story** / **Before the flight** (Changi Airport, KrisShop, Lounges, SilverKris.com) / **Cabins** (Suites and First Class, Business, Premium Economy, Economy) / **Dining Experience** (Culinary Experts, Book the Cook, Special Meals, Meal Requests) / **In-flight Entertainment & Connectivity**.

Row structure and type **[LIVE]**:

```
[hairstroke]  div.dwc--SubNav__HorizontalRule
                border-bottom: 1px solid #E5E9F0 (rgb(229,233,240)); padding: 6px 0; height: 13px
[link row]    div.dwc--SubNav__Link  →  margin-top: 10px; width: 262.8px
                a: proxima-nova-regular 14px / 400, line-height 16.8px,
                   letter-spacing: 0.28px, colour #666666, text-decoration: none
[column head] a.dwc--SubNav__Header
                proxima-nova-regular 16px / 600, letter-spacing: 0.28px,
                colour #00266B, line-height 16px, margin-top: 10px
[overflow row] "More …" + a small chevron, 14px, colour #666666
```

So: column heading in navy semibold, hairline-separated link rows in mid-grey, and an explicit "More …" escape on each column instead of a 20-link list. Each column is capped at 4–5 visible rows. That is a good density decision.

External links are marked **inline** with a trailing ↗ glyph inside the row (e.g. `SilverKris.com ↗`, `KrisShop ↗`, `Pelago ↗`, `Singapore Airlines Foundation ↗`), and the footer repeats the legend in words. **[LIVE]**

### 1.5 Locale / region selector **[LIVE, LIVE-flow]**

The button opens a **lightbox**, not a dropdown:

| Element | Values |
|---|---|
| Overlay `.dwc--LightBox__Bg` | `position: fixed; inset 0; background: rgba(0,0,0,0.5); z-index: 80`, `1440 × 900` |
| Card `.dwc--LightBox__Content.dwc--LightBox__Display` | white, `740 × 1310`, `border-radius: 3px`, `padding: 16px 40px 32px`, centred at `x = 343` |
| Scroll body `.dwc--LightBox__Cell` | `height: 900px; overflow-y: auto`, `scrollHeight: 1400` → **the body scrolls, the card overflows the viewport and is not clipped** (checked deliberately) |
| Title `h2.dwc--LocaleList__Header` | `28px / 500`, `#00266B`, `margin-bottom: 20px` |
| Region label | `16px / 500`, `#00266B`, `margin: 30px 0 20px` |
| Option | `<button>`, `14px / 400`, `#0045C5` (`rgb(0,69,197)`), `inline-block`, `height: 28px` |
| Inventory | 127 focusable items; groups **Asia-Pacific / Europe / Africa & Middle East / The Americas** |

**The valuable part is the inventory model:** it lists country *and* language, with a native-script duplicate wherever the language differs from English — `China - English` / `中国 - 简体中文`, `Hong Kong SAR, China - English` / `中國香港特別行政區 - 繁體中文`, `Japan - English` / `日本 - 日本語`, `South Korea - English` / `대한민국 - 한국어`, `Thailand - English` / `ประเทศไทย - ภาษาไทย`, `Vietnam - English` / `Việt Nam - Tiếng Việt`. Most airline sites make you pick a language on a second screen after a country.

### 1.6 `Log in` and news alert **[LIVE-flow, partly UNVERIFIED]**

`Log in` is a `<button aria-label="Log in to access your account">`; `Sign Up` is an `<a aria-label="Sign up for a new account">`. Both are `proxima-nova`, and both live inside `.dwc--SiaHeader__Login`. The news alert is a collapsible region — `button "News Alert Section" [aria-expanded=false]` at the top of the header plus a `dwc--newsAlert__container` link reading *"Important / Advisory on phishing scams and good cyber hygiene"*, with a `View all` link in the expanded panel. I did **not** open the login panel or attempt any authentication. **[UNVERIFIED]** — see §7.

### 1.7 Mobile header and mobile menu (375 px) **[LIVE, LIVE-flow]**

Header collapses to `60px`; the desktop nav is `display: none` (measured width `0`). Three controls sit top-right: a news-alert **bell** (`21 × 22`, `aria-label="News Alert Section"`), an account button, and a hamburger `button` labelled **`Toggle Menu`** (`~28 × 28`).

`Toggle Menu` opens a **right-side drawer** over a dimmed page, on the same `#00266B`:

- Top row: `CHAT & SEARCH` and `HELP` (uppercase, letter-spaced, white) + a hairline.
- Then large uppercase rows, each with a `›`: `PLAN TRAVEL`, `FLYING WITH US`, `TRAVEL INFO`, `PPS CLUB & KRISFLYER`, `CORPORATE`, **`SEARCH FLIGHTS`** (a sixth item that does not exist on desktop).
- Then `LOG IN | SIGN UP`.
- Then a boxed locale control: `🌐 UNITED KINGDOM · ENGLISH` with a chevron.

**Observed defect [LIVE]:** that locale button wraps mid-word — it renders `ENGLIS` on one line and a lone `H` on the next. A fixed-width control with `white-space: nowrap` (or a shorter label like `UK · EN`) fixes it.

---

## 2. The booking widget

This is the most interesting component on the site, and it is built on a **different stack from the rest of the page**: React + React Aria + **Tailwind** (`flex h-full select-none flex-col justify-center outline-none focus-visible:ring-1.5`, `palette-body-default`, `text-stroke-active`, `shadow-md`, `rounded-sm`), while the surrounding page is AEM with `dwc--`/`pl-` BEM CSS. Design tokens are exposed as CSS custom properties on the element, e.g. `--accent-matteBlue: #2275d3`, `--mono-white: #fff`, `--mono-nightBlack: #222`.

### 2.1 Tab strip **[LIVE]**

Five tabs: `Book trips`, `Manage booking`, `Check in`, `Flight status`, `Flight schedule`.

```
font-family: proxima-nova, Open_Sans, Arial, Helvetica, sans-serif
font-size: 12px   font-weight: 700   letter-spacing: 1.5px   text-transform: uppercase
padding: 14px 10px   flex: 1 1 0%
active:   background #FFFFFF, colour #00266B
inactive: background rgba(0,0,0,0.7), colour #FFFFFF
radius on the leading corner: 16px 0 0
```

The inactive tabs are **translucent black**, so the hero image reads through the tab strip. The active tab is a white "tab" that visually joins the white widget card. Clean, and it saves the card a header row.

**Duplicate markup [LIVE]:** two `<tablist>` elements with the same five labels exist in the DOM (an uppercase set and a title-case set). After clicking `Manage booking`, the two sets **disagreed**: one reported `aria-selected=true` on `BOOK TRIPS`, the other on `Manage booking`. A screen-reader user finds two tablists, one of them stale. (The legacy header is neutralised with `tabindex="-1"`, so only the tabs leak.)

### 2.2 Trip type and class **[LIVE]**

- `Book Flights / Redeem Flights` — a pill segmented control, active segment solid blue, `border-radius: 50px`.
- `Return` / `One-way` — native `input[type=radio]` behind custom-styled circles (standard, and the accessible names compute correctly: ARIA snapshot gives `radiogroup "Trip type" → radio "Return"`, `radio "One-way"`).
- `Multi-city` — an `<a>` rendered as a `<span role="link">` with a chevron. **[LIVE]**
- `More booking options` — pill button, `197.9 × 40px`, `background #FFFFFF`, `border: 1px solid #E5E7EB`, `border-radius: 50px`, `box-shadow: 0 1px 2px rgba(0,0,0,0.05)`, `padding: 7px 8px`, `16px / 400`, `aria-expanded=false`.
- `Apply promo code` — text link, `16px / 500`, colour `#0057A6` (`rgb(0,87,166)`, 7.2:1 on white). **[LIVE]**
- `Try our new booking experience` + `BETA` chip — a checkbox (`#new-booking-experience`) with an orange chip: `background #FF9F00`, `border-radius: 10px`, `11px / 600`, `letter-spacing: 1.496px`, white text, `padding: 0 6px`. Shipping an opt-in beta instead of a forced migration is a good pattern; the chip's contrast is a flaw (§5.3).

### 2.3 From / To airport picker **[LIVE, LIVE-flow]**

**Resting state.** The field is a `div[role="button"][tabindex="0"]` with `aria-label="Departure city, LON London"`, `121 × 46px`, `border-radius: 2px`, inside a wrapper carrying `cursor-pointer`, `border: 1px solid #E5E9F0`, `transition-all duration-200 ease-in-out`, `hover:border-stroke-active`. Contents are two stacked lines:

```
IATA CODE   proxima-nova-semibold  28px / 700  line-height 33.6px  colour #00266B  uppercase   → "LON"
City        proxima-nova-semibold  12px / 600  letter-spacing 1.44px (0.12em)  colour #222222  uppercase  → "LONDON"
```

The swap control between From and To is a `32 × 32` circle: `background #E5E9F0`, `border-radius: 9999px`, `padding: 6px`, `box-shadow: 0 1px 2px rgba(0,0,0,0.05)`, `aria-label="Swap origin and destination"`.

**Focused state — the field transforms [LIVE].** On click the wrapper swaps classes and the field *grows*:

```
wrapper (active): h-lg-4 rounded-sm border cursor-text bg-mono-white
                  border-stroke-active shadow-focus
measured: 121 × 46px  →  364 × 64px
inner label: relative block; input: 330 × 22px, proxima-nova-regular 16px / 22.4px
label "From": palette-body-xsmall, text-stroke-active, opacity 0.8
```

So the compact code block becomes a **full-width text input with a label above it**. This is the single best structural idea in the widget: you keep a dense, scannable summary at rest and still get a proper typing target on focus, without a modal.

**Results dropdown [LIVE].**

| Property | Value |
|---|---|
| Container | `position: absolute; left: 0; top: 68px; z-index: 99; min-width: 398px; width: max(content, 398px); background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 4px` |
| Shadow | `rgba(0,0,0,0.1) 0 4px 6px -1px, rgba(0,0,0,0.1) 0 2px 4px -2px` (Tailwind `shadow-md`) |
| List | `ul` `max-height: 275px; overflow-y: auto; padding-bottom: 20px` |
| Row | `li` `display: flex; padding: 8px 16px; height: 56px; cursor: pointer; hover: background #E5E9F0` |
| Icon | `20 × 20` SVG departure arrow, `fill-icon-primary`, `margin-right: 8px` |
| Primary line | `16px / 20px`, colour `#222222` → `"Aalborg, Denmark"` |
| Secondary line | `14px / 400`, colour `#666666` → `"Aalborg"` (the *airport* name) |
| IATA chip | `span` `42 × 20px`, `background #222222`, colour `#FFFFFF`, `border-radius: 2px`, `text-align: center`, `font-proximanova-semibold`, `14px / 20px` |

The row answers "which one?" three ways: **city, country** → **airport name** → **IATA code**. For a city like London or Aalborg that is exactly the disambiguation a traveller needs.

**Search behaviour [LIVE-flow].** Typing `sing` filtered **555 rows → 3**:

```
Singapore, Singapore / Changi / SIN
Angelholm-Helsingborg, Sweden / Helsingborg/Angelholm / AGH
Lucknow, India / Chaudhary Charan Singh / LKO
```

Matching is across city, airport name **and** IATA code, best match first. The matched substring is re-rendered in the semibold cut of the same typeface:

```html
<div class="truncate text-base/3 text-body-primary">
  <span class="font-proximanova-semibold">Sing</span>apore,
  <span class="font-proximanova-semibold">Sing</span>apore
</div>
```

Highlighted text is `proxima-nova-semibold`, computed `font-weight: 700`, `16px`, colour unchanged (`#222222`). A clear control appears inside the input: `div` `28 × 24px`, `position: absolute; right: 8px; top: 50%; transform: translateY(-50%)`, `aria-label="Clear search"`, `cursor: pointer` — **but it is a `div` with no role and no `tabindex`, so it is invisible to assistive tech and unreachable by keyboard.**

**Empty state / default state [LIVE].** With an empty query the list is **all 555 airports in plain A–Z order**, starting at `A Coruna …`. There is **no "recent searches", no "popular from London", no country grouping, no A–Z index**. It is a scrollable alphabetical haystack with a 275 px window. See §5.10.

**Keyboard [LIVE-flow].**

| Key | Observed |
|---|---|
| `Escape` | closes the dropdown (verified: list height → `0`) |
| `ArrowDown` / `ArrowUp` | **no effect** — the hovered-row background is the only highlight, and with the pointer parked away from the list no row is highlighted at all; there is no active-descendant |
| `Enter` | no selection mechanism reaching the list |

**ARIA — the big one [LIVE].** The autocomplete has **no ARIA whatsoever**:

```
input[name="page-action-input-field"]
  role="button"                    ← a text input announced as a button
  (no aria-expanded, aria-controls, aria-autocomplete, aria-activedescendant, aria-haspopup)
popup div        : no role
ul               : no role           ← should be role="listbox"
li               : no role, no aria-selected   ← should be role="option"
no aria-live region anywhere in the picker
```

A screen-reader user types `sing`, and **nothing is announced** — no result count, no options, no way to move into the list. The `role="button"` also actively misinforms: it tells AT this is a button, not a textbox/combobox.

**Mobile [LIVE].** At 375 px the same picker becomes a **bottom sheet**, not a dropdown:

```
overlay: div.fixed.inset-0.z-50.overflow-hidden        (375 × 812)
sheet:   div.fixed.flex.max-w-full.inset-x-0.bottom-0  (375 × 744, y = 68)
         titled "Departure city"
```

### 2.4 Date picker **[LIVE, LIVE-flow]**

Clicking the departure-date field opens a **two-month panel inside the widget card**:

| Property | Value |
|---|---|
| Panel | `div.twp.absolute`, `1016 × 538px` at `(204, 214)` |
| Months | `December 2026` and `January 2027` side by side (today = 11 Dec 2026) |
| Month column | `flex flex-col items-center gap-md-1 h-[397px]` |
| Month title | `span.text-heading-secondary`, `proxima-nova-semibold 16px / 600`, colour `#222222`, `data-month-title="2026-12"` |
| Weekday row | `#week-days`, each cell `47px` wide, `16px / 600`, colour **`#999999`**, `padding-bottom: 8px`, `justify-content: space-between`, `gap: 16px` |
| Day cell | `<button>`, `47 × 50.4px`, `padding: 6px 0`, `min-height: 49px`, `border-radius: 2px` |
| Enabled day | text `#262626` (`rgb(38,38,38)`), `cursor: pointer`, `group-hover:text-white` |
| Disabled day | text `#999999`, `cursor: not-allowed` (past dates: 1–10 Dec greyed) |
| Selected day | `background #2275D3`, white text, `box-shadow: rgb(34,117,211) 0 0 0 1px inset` |
| Prev / next | `button[aria-label="Next month"]`, `30 × 64px`, `background #2275D3`, white, `border-radius: 30px 0 0 30px` — a **half-pill tab attached to the calendar edge**, `position: absolute; right: 0` |
| Footer | `Clear dates` — `span`, `16px`, colour `#0045C5`, `cursor: pointer`; `DONE` — `button`, `102.66 × 48px`, `#00266B`, white, `border-radius: 4px`, `12px / 600`, `letter-spacing: 1.44px`, uppercase, `padding: 16px 32px` |
| Resulting value | `13 Dec, Sun` — day, month, weekday |

**The fare slot [LIVE].** Every day cell reserves space below the number for a price that is never rendered:

```html
<button class="relative flex justify-center min-h-[49px] cursor-pointer items-start ...">
  <div class="flex flex-col items-center">
    <p class="palette-body-default text-neutral-800">13</p>
    <div class="mt-[2px] flex h-[14px] w-[47px] items-center justify-center"></div>
    <!-- ↑ empty fare slot, 47 × 14px, on every date -->
  </div>
</button>
```

The UI is *built* for per-date fares and ships without them. That 14 px × 7 columns × 6 rows of dead space is visible padding, and the traveller gets no price signal until after the search.

**Range shading [UNVERIFIED].** Only a departure date was set (`13 Dec, Sun`); there is no visible shading between two chosen dates in the single-date state I reached, and I did not complete a return-date pick. No fares are shown in the calendar at all, so there is no fare-density cue to study.

**Keyboard [LIVE-flow].** The two month grids carry `role="grid"`, but there are **no `role="row"` and no `role="gridcell"`** anywhere inside them. Each day button's accessible name is just the number (`"13"`) — no month, no year, no selected state. The "DONE" button is only reachable by tabbing through every day cell in both months. `Escape` closes the panel.

### 2.5 Passengers and class picker **[LIVE, LIVE-flow]**

| Property | Value |
|---|---|
| Panel | `div.overflow-auto.rounded-sm.border.border-stroke-primary.bg-white.shadow-md`, `331 × 583px`, `max-height: 667.5px`, `overflow-y: auto`, `position: absolute`, **`z-index: 100000`** |
| Semantics | `role="dialog"` (no `aria-modal`) |
| Section header | `Passengers` — navy semibold |
| Row layout | `flex items-center justify-between`, `283px` wide, `42px` tall, `padding: 0 24px 20px` on the group |
| Row label | `palette-body-default-semibold`, `16px / 600`, `#222222` |
| Row helper | `proxima-nova-regular 14px / 400`, line-height `19.6px`, colour `#666666`, `79.6px` wide |
| Steppers | `button` `32 × 32px`, `aria-label="Decrease Counter"` / `"Increase Counter"`; disabled state `cursor: not-allowed`; grey filled circle at 0, solid `#2275D3` circle for `+` |
| Divider | `divide-y divide-solid divide-stroke-primary` → `1px #E5E9F0` between sections |
| Class rows | `proxima-nova-semibold 16px / 600`, `#222222`; selected row background `#E5E9F0` with a chevron/check mark |
| Class order | Economy → Premium Economy → Business → Suites / First |
| Footer | `DONE` button |

Contents: `Adults / 12+ years old`, `Children / 2-11 years`, `Infants / 0-23 months`, then `Class`.

Two things are genuinely good here: the **age bands are written out** (`12+ years old`), which removes the "is my 11-year-old a child?" question; and the **class list runs cheapest-first with the current class pre-selected**, so the default is the honest default.

Two things are wrong: the stepper labels are **generic** — a screen reader hears `"Increase Counter"` three times with no indication of which passenger type; and the panel contains an **unstyled button** that never got residual styling: `button[aria-label="Dismiss"]` computing to UA defaults (`background #F0F0F0`, `border: 2px outset`, `font-family: Arial`, `13.33px`, `16 × 6px`). A CSS reset miss.

**Limits [UNVERIFIED].** I did not drive the `+` control to its ceiling, so the actual maximum passenger counts (and any party-composition rule) were not verified.

### 2.6 Other tab panels — the copy is the feature **[LIVE]**

Each secondary tab states its purpose in one line under the tab strip, and the copy is specific rather than decorative:

| Tab | Heading line | Fields / extra |
|---|---|---|
| **Book trips** | — | Book/Redeem, Return/One-way/Multi-city, From/To, dates, passengers, Search |
| **Manage booking** | *Retrieve and view your booking details* | `Booking reference or e-ticket number` — placeholder **`E.g. ABC123 or 1234567890123`**; `Last / Family name (as in booking)`; button `MANAGE BOOKING` |
| **Check in** | *Available 48h to 1.5h before your flight* | Same two fields; button `CHECK IN`; plus a Scoot note: *"If the first flight in your itinerary is operated by Scoot, you may be eligible to check in online using your SQ booking reference / e-ticket number."* + `Learn more` |
| **Flight status** | *Track real-time flight information* | `ROUTE` / `FLIGHT NUMBER` segmented control, Departure city, Arrival city, Departure date, `SEARCH`; plus *"Stay updated with flight notifications on WhatsApp. Subscribe now."* |
| **Flight schedule** | *Plan your trip according to schedule* | Return / One-way, Departure city, Arrival city, **`Departure date (Optional)`**, **`Return date (Optional)`**, `SEARCH` |

Four separate wins in one small table: the check-in window is stated before you try (`48h to 1.5h`), the booking-reference format is shown as an example, "optional" is declared rather than implied on the schedule tab, and the Scoot edge case is disclosed in place.

### 2.7 Validation **[LIVE-flow]**

Clicking `SEARCH` with an empty destination and no return date marked the offending fields **red and nothing else**:

```
wrapper class appended: border-stroke-negative focus:border-stroke-negative group-hover:border-stroke-negative
computed border-color:  rgb(220, 2, 2)   → #DC0202
computed label colour:  rgb(220, 2, 2)
```

Measured alongside: `document.querySelectorAll('[role="alert"]').length === 0`, **no** `aria-invalid`, **no** `aria-describedby`, and **no error text anywhere in the page** (`/please|required|invalid/i` on `body.innerText` → false; `alerts: 0`). Departure date and Return date also turned red. The error is signalled **by colour alone** — a WCAG 1.4.1 (Use of Colour) failure and invisible to a screen reader.

### 2.8 Keyboard and focus system **[LIVE-flow, LIVE]**

Tab order through the header and widget, captured keypress by keypress:

```
1  logo (<a>)
2–6  Plan travel, Flying with us, Travel info, PPS Club & KrisFlyer, Corporate
7    news alert region
8    "Advisory on phishing scams…" link
9    View all
10   CHAT (button)
11   Help        12  Feedback      13  locale button
14   Log in      15  Sign Up
16–20  Book trips, Manage booking, Check in, Flight status, Flight schedule
21–24  the four radios (Book/Redeem, Return/One-way)
25   Multi-city  (span[role=link])
26   Departure city (div[role=button])
```

Two observations. **There is no skip-to-content link** — the first Tab reaches the logo and it takes 15 stops to get past the header. And the DOM order puts the **main nav before the utility strip**, while the utility strip is visually *above* the nav; the visual-to-DOM order is inverted for that row.

Focus indicators are **three different things**, measured on the focused element:

| Element | `outline` | Verdict |
|---|---|---|
| `Help`, `Feedback`, `CHAT`, `Log in`, `Sign Up` | `1px auto rgb(16,16,16)` | Browser default, near-black, on `#00266B` → ~1.4:1, effectively invisible |
| Locale button | `3px none rgb(255,255,255)` | **No outline at all** |
| Active booking tab | `3px auto rgb(0,38,107)` | Navy on white — fine |
| Inactive booking tab | `3px auto rgb(255,255,255)` | White on navy — fine |
| `Flight status` tab | `1px auto rgb(70,70,70)` | Inconsistent with its siblings |
| Departure city field | `outline: 2px solid transparent` + `box-shadow: 0 0 0 2px #FFFFFF, 0 0 0 3.5px #0045C5` | The only good one: 2 px white spacer + 1.5 px accent blue |

The widget team clearly knows how to draw a focus ring (the field's is correct); the header team used whatever the browser gave them.

### 2.9 Mobile booking widget (375 px) **[LIVE]**

At 375 px the tab strip is gone and the widget restructures:

```
[ BOOK FLIGHTS | REDEEM FLIGHTS ]   pill segmented control, active segment #2275D3, white text
( • ) Return   ( ) One-way   Multi-city ›
[ LON / LONDON ]  ⟳  [ Arrival city ]     a 116 × 46 field either side of the swap pill
[ Manage booking                        › ]   full-width bordered row
[ Check in                              › ]
[ Flight status                         › ]
[ Flight schedule                       › ]
[ ✦ Get best flights quicker                ]   light-blue promo box
[   Search and compare fares easier      › ]
```

The four secondary tabs become a **stacked list of full-width rows with chevrons** — a good translation of a tab strip to a narrow screen, and each row gets a real touch target.

**Defect [LIVE]:** in this state the **departure date, return date, passengers and class fields and the `SEARCH` button are not visible**. A `Departure date` element exists in the DOM at zero size (mobile variant hidden); `input[name="page-action-input-field"]` count is `0`; no visible `SEARCH` button. At 375 px the homepage widget therefore presents From/To and the four secondary rows only. It is **[UNVERIFIED]** whether the date/pax/Search controls appear after both From and To are chosen — I did not complete that flow.

---

## 3. Other home sections

### 3.1 Hero **[LIVE]**

Full-bleed navy hero (`#00266B`) with a subtle globe/map motif, ~`700px` tall at 1440 px. The booking widget **overlaps the hero bottom edge**, so the white card reads as a floating panel. The only `h1` on the page is the visually-hidden `Singapore Airlines` — `sigvar-regular 26px / 700`, `#00266B`, `margin-bottom: 20px`. The visible hero carries no headline; the booking widget *is* the hero.

### 3.2 Featured fares **[LIVE]**

`h2` **`Featured fares from London`** — `sigvar, Helvetica, Arial, sans-serif`, `24px / 400`, `line-height: 28.8px` (1.2), `#00266B`. Next to the heading is a **city switcher** (`button`, `aria-expanded=false`) and on the right a `View all ›` link.

The switcher's dropdown is a real listbox and behaves well:

```html
<div id="city-dropdown-menu" class="fare-deal__dropdown-content"
     role="listbox" aria-label="Select origin city" aria-activedescendant="city-option-1">
  Manchester / London
```

`Escape` closes it (height → `0`). So the *marketing* dropdown has proper listbox ARIA and keyboard dismissal — which sharpens the contrast with the booking widget's autocomplete (§5.1).

Grid: 4 tiles per row, 8 tiles total (`Singapore From GBP 700`, `Sydney GBP 964`, `Kuala Lumpur GBP 634`, `Bangkok GBP 664`, then `Penang GBP 677`, `Phuket GBP 694`, `Ho Chi Minh City GBP 705`, `Phnom Penh GBP 706`). Each tile is a photo with the text overlaid bottom-left: destination name (white, semibold), `Economy` (white), `From GBP n` (white, larger). Fare-deal links carry a full descriptive label — `aria-label="View fare deals to Singapore in Economy class from GBP 700"` — which is exactly right, since the visible text is fragmented over the image.

**There is no separate "destination inspiration" section** on the UK home page. The eight fare tiles are the destination module. **[LIVE]** (verified by reading every `h1`–`h3` on the page: *Singapore Airlines*, *Featured fares from*, *Current offers and more* ×2, *New Travel Experience*.)

### 3.3 Current offers **[LIVE, descriptive detail visual]**

`h2` `Current offers and more` at the same `sigvar 24px / 400`. Four white cards in a row, each: a top image, a **dark translucent expiry chip overlaid at the image's bottom-right** (`Ends 30 Dec`, `Ends 31 Dec`, `Ends 15 Dec`), then a title, a 2–3 line description, then a `Learn more` link in blue. Content is mixed merchandise (a weekly-flights notice, a KrisFlyer/Marriott Bonvoy status tie-in, a hotel-booking miles code, a KrisShop bonus-miles offer) — including an explicit promo code in body copy: *"Use code HOTEL8MPD to earn bonus miles on your stay. Till 31 Dec 26. T&Cs apply."*

That last one matters for Itinera: the offer communicates **the code, the deadline and the terms, on the card**, instead of "click to reveal".

### 3.4 New Travel Experience **[LIVE]**

`h2` `New Travel Experience`, a four-tile cabin gallery (First / Business / Premium Economy / Economy, each `NEW … Start Exploring`), and then a **seamless tab strip** (`tablist "Homepage seamless tabs"`) with four tabs:

| Tab | Body copy |
|---|---|
| `Mobile app` (selected) | *Seamless travel made easy* — "Book and manage flights on the go. Jet off on app-exclusive fares. Travel seamlessly with the SingaporeAir mobile app now." → `LEARN MORE` |
| `KrisFlyer/PPS Club` | *A world of elevated rewards awaits with KrisFlyer* — "Enjoy exclusive benefits and privileges with the rewards programme." → `LEARN MORE` |
| `Student` | *Enjoy student privileges* — "Travel smart with exclusive perks, including up to 50kg of checked baggage, on your academic journey." → `LEARN MORE` |
| `HighFlyer` | *The Amex SIA Business Credit Card offers exclusive rewards* — "Fast track to KrisFlyer Elite Gold and enjoy up to 38,000 HighFlyer points. T&Cs apply." → `LEARN MORE` |

Tab type: selected `"Proxima Nova", proxima-nova 16px / 600`, white; unselected `proxima-nova-regular 16px / 400`, `rgba(255,255,255,0.8)`; `padding: 8px 0`. Note the Student tab leads with a **concrete number** (50 kg), not an adjective.

### 3.5 Footer **[LIVE]**

Four columns — `COMPANY`, `GROUP PARTNERS`, `WHERE WE FLY`, `SUPPORT` — headings uppercase, letter-spaced, small and grey; links in dark grey; **external links get a trailing ↗** (`KrisShop ↗`, `Pelago ↗`, `Singapore Airlines Foundation ↗`).

Then three **Skytrax World Airline Awards 2026** badges (gold laurel): *Best Airline in Asia*, *World's Best Airline*, *World's Best Economy Class*.

Then the bottom bar: `Scoot` + `Singapore Airlines` logos on the left; `Privacy policy | Cookie policy | Terms & conditions | Keeping your data safe | Report vulnerability` as a single pipe-separated line; the plain-language legend *"Hyperlinks with this icon ↗ are links to third-party websites. Use of such websites is subject to their terms and conditions."*; six social icons in outlined circles (facebook, instagram, youtube, X, linkedin, tiktok); the `STAR ALLIANCE` wordmark on the right; and a repeated botanical **watermark** along the very bottom edge.

The `WHERE WE FLY` column is destination-entry SEO done as navigation: `From United Kingdom`, `Flights to Countries`, `Flights to cities` — the door out of the fare grid for someone who has not decided yet.

---

## 4. System: spacing, grid, type, motion

### 4.1 Grid and container **[LIVE]**

| Token | Value |
|---|---|
| Root font-size | `16px` (`html { font-size: 16px }`) |
| Page container | `max-width: 1080px; margin: 0 auto` — used by the header, every home module and the footer |
| Full-bleed exceptions | hero and section backgrounds only (`.static-highlights-section`, `max-width: 1430px`) |
| Booking-card inner width | `1016px` for the calendar panel |
| Locale lightbox card | `740px` |
| Mega-menu grid | 4 × `262.805px`, `column-gap: 9.6px` (`0.6rem`), `row-gap: 28.8px` (`1.8rem`) |

Note `262.805px` and `9.6px` — a 4-column grid inside 1080 px with rem fractional gaps. The `0.6rem`/`1.8rem` spacing steps are the tell that this is a rem-token system on a 16 px base.

### 4.2 Radii **[LIVE]**

| Element | Radius |
|---|---|
| Fields, dropdown panels, cards, buttons (default) | `4px` (`rounded-sm`) |
| Booking-widget field wrapper | `2px` |
| IATA chip, selected calendar day | `2px` |
| Locale lightbox card | `3px` |
| Booking tab strip, leading corner | `16px 0 0` |
| Pill controls (`More booking options`, `Book/Redeem`, swap) | `50px` / `9999px` |
| Calendar prev/next buttons | `30px 0 0 30px` (one side only) |
| `BETA` chip | `10px` |

A tight two-scale system: **4 px for containers and controls, 2–3 px for micro-chips, full pills for segmented controls only**. No 8/12/16 px drift.

### 4.3 Elevation **[LIVE]**

Only **one** shadow is defined, and it is used everywhere a floating layer appears:

```
shadow-md  =  rgba(0,0,0,0.1) 0 4px 6px -1px,
              rgba(0,0,0,0.1) 0 2px 4px -2px
```

Seen on: the airport dropdown, the passengers panel, and the `More booking options` pill (`0 1px 2px rgba(0,0,0,0.05)` — a lighter variant). The mega-menu uses **no shadow**, only a `rgba(0,0,0,0.5)` dim overlay. Separately, the widget defines a `shadow-focus` used on the focused field alongside its ring. Consistent, cheap, and it keeps the flat-white aesthetic.

### 4.4 Typography **[LIVE]**

Two families, with a strict role split:

| Role | Family | Size / weight | Notes |
|---|---|---|---|
| Display / section headings | **`sigvar`**, `sigvar-regular` (fallbacks `Helvetica, Arial, sans-serif`) | `24px / 400`, `line-height 28.8px` | H2s: *Featured fares from*, *Current offers and more*, *New Travel Experience* |
| Page H1 (visually hidden) | `sigvar-regular` | `26px / 700` | |
| Section title (lightbox) | `proxima-nova` | `28px / 500` | *Select location and language*, colour `#00266B` |
| Body / UI base | `proxima-nova-regular`, `"Open Sans", Arial, Helvetica, sans-serif` | `14px / 400` | page default, colour `#222222` |
| Emphasis / values | `proxima-nova-semibold` | `16px / 600` | field values, class names, IATA code at `28px / 700` |
| Nav | `proxima-nova` | `13px / 400`, `ls 1px`, uppercase | |
| Utility / legal | `proxima-nova` | `11px / 500`, `ls 1.5px`, uppercase | |
| Button / tab labels | `proxima-nova-semibold` | `12px / 600`, `ls 1.44px` (`0.12em`), uppercase | Search, Done, tabs |
| Helper text | `proxima-nova-regular` | `14px / 400`, `lh 19.6px`, `#666666` | |
| Micro (city line, chip) | `proxima-nova-semibold` | `12px / 600`, `ls 1.44px` | |

Line-height is consistently **1.2 for headings and 1.4 for helper text**. Letter-spacing is used as a device, not a decoration: **`0.12em` for small uppercase labels**, `1px`/`1.5px` for nav and utility text.

Palette actually observed:

```
Navy brand      #00266B   rgb(0, 38, 107)      headings, header, primary buttons
Accent blue     #2275D3   rgb(34, 117, 211)    selected states, calendar, steppers
Link blue       #0045C5   rgb(0, 69, 197)      links, focus ring, "Clear dates"
Link blue alt   #0057A6   rgb(0, 87, 166)      "Apply promo code", "Learn more"
Gold accent     #FF9F00   rgb(255, 159, 0)     sub-menu hover
Body text       #222222   rgb(34, 34, 34)
Secondary text  #666666   rgb(102, 102, 102)
Disabled / mute #999999   rgb(153, 153, 153)
Hairline        #E5E9F0   rgb(229, 233, 240)   (also  #E5E7EB on the widget border)
Surface grey    #E5E9F0   rgb(229, 233, 240)   hover rows, selected class row
Page background #F7F7F7   rgb(247, 247, 247)
Error           #DC0202   rgb(220, 2, 2)
```

### 4.5 Motion **[LIVE]**

| Transition | Value |
|---|---|
| Mega-menu dim overlay | `0.3s linear` |
| Sub-menu link colour | `color 0.4s` |
| Header nav link | `0.4s ease` |
| Widget field hover/focus | `transition-all duration-200 ease-in-out` (200 ms) |
| Calendar / stepper / done buttons | `transition duration-200 ease`. |

Everything is in a narrow **200 ms / 300 ms / 400 ms** band. No springs, no bounces, nothing above 400 ms — the feel is deliberately calm.

---

## 5. Accessibility

### 5.1 The airport autocomplete has no semantics **[LIVE]**

Restated here because it is the most consequential issue on the site. The trigger input is `role="button"`; there is no `aria-expanded`, `aria-controls`, `aria-autocomplete`, `aria-activedescendant` or `aria-haspopup`; the popup `div` and `ul` have no role; `li` rows have no `role="option"` and no `aria-selected`; and there is **no live region**. Arrow keys do nothing. The single most-used control in a booking flow is unusable with a screen reader, and the correct pattern already exists elsewhere in the same page (the fare-deal `role="listbox"` with `aria-activedescendant`, §3.2).

### 5.2 Validation is colour-only **[LIVE-flow]**

`#DC0202` border and label, no text, no `role="alert"`, no `aria-invalid`, no `aria-describedby`. Two independent failures: WCAG 1.4.1 (colour as the only means) and a silent failure for screen-reader users, who are told nothing at all.

### 5.3 Contrast defects **[LIVE, computed]**

Ratios computed from the measured hex values against the measured backgrounds:

| Element | Foreground / background | Ratio | Verdict |
|---|---|---|---|
| Calendar weekday headers (`Sun`–`Sat`), 16 px / 600 | `#999999` on `#FFFFFF` | **2.85:1** | Fails AA (needs 4.5:1; 16 px/600 is not "large text") |
| Disabled/past calendar days | `#999999` on `#FFFFFF` | 2.85:1 | Inactive — exempt, but it is the same grey as the *active* weekday header, so the two are indistinguishable |
| `BETA` chip, 11 px / 600 | `#FFFFFF` on `#FF9F00` | **2.06:1** | Fails AA badly |
| Header utility links | `#FFFFFF` on `#00266B` | 14.09:1 | Passes |
| Body text | `#222222` on `#FFFFFF` | 15.9:1 | Passes |
| Secondary text | `#666666` on `#FFFFFF` | 5.74:1 | Passes |
| Links | `#0045C5` on `#FFFFFF` | 7.90:1 | Passes |
| Accent blue (white text on it) | `#FFFFFF` on `#2275D3` | 4.61:1 | Passes, but only just — a 12 px uppercase label on it has no headroom |

### 5.4 Focus visibility **[LIVE]**

Measured on focused elements: the header's links and buttons carry the **browser default `1px auto rgb(16,16,16)`** on a `#00266B` background — roughly 1.4:1, which is invisible in practice — and the locale button computes to `outline: 3px none` (**no outline at all**). The booking-tab group is inconsistent (two tabs white, one `#00266B`, one `rgb(70,70,70)`). Only the widget fields draw a deliberate ring (`2px #FFFFFF` + `1.5px #0045C5`).

### 5.5 Duplicated tablists **[LIVE]**

Two `<tablist>` elements with the same five labels, and after interaction they **disagreed** on `aria-selected`. Assistive tech is offered two tab sets, one of them wrong.

### 5.6 Date picker semantics **[LIVE]**

`role="grid"` with no `role="row"` and no `role="gridcell"`. Day buttons are named by their number alone — `"13"` — so there is no month, year or selected state in the accessible name, and no live announcement when the month changes. Reaching `DONE` means tabbing through up to 62 day cells.

### 5.7 Keyboard-reachable controls that are not controls **[LIVE]**

- `Clear search` — a `div` with `aria-label="Clear search"`, no `role`, no `tabindex`. Mouse-only.
- `Multi-city` — a `span[role="link"]`. It is in the tab order, but it is not an `<a>`: no URL on hover, no open-in-new-tab, no context menu.

### 5.8 Non-focusable / mislabelled steppers **[LIVE]**

The passenger steppers are labelled `"Increase Counter"` / `"Decrease Counter"` with no passenger type. Three identical announcements in one dialog.

### 5.9 No skip link **[LIVE-flow]**

The first Tab stop is the logo; there are 15 stops before the main content. No `Skip to content`.

### 5.10 Dialog hygiene **[LIVE]**

The passengers panel is `role="dialog"` **without `aria-modal`**, and it contains an unstyled `button[aria-label="Dismiss"]` (UA default `2px outset`, Arial 13.33 px, `16 × 6px`). The date picker's panel has no dialog/grid-container role at all.

---

## 6. (A) 15 details worth adopting in Itinera

Each entry: **the detail**, then **why it helps the traveller**.

1. **A one-line purpose statement under every tab in the booking widget.** *"Manage booking → Retrieve and view your booking details"*, *"Flight status → Track real-time flight information"*, *"Check in → Available 48h to 1.5h before your flight."* **[LIVE]** — The traveller knows which tab to open without opening two of them, and the check-in one pre-empts the most common wasted attempt by stating the window up front.

2. **Example-format placeholders on reference fields.** `E.g. ABC123 or 1234567890123`. **[LIVE]** — "What am I supposed to type here?" is the main reason people abandon a retrieve-booking form. Showing the shape of a valid answer removes the guess.

3. **Prefill the origin as a big IATA code plus city, not a text field.** `LON` at `28px / 700` over `LONDON` at `12px / 600`. **[LIVE]** — The majority of sessions start from home. Confirming a pre-filled origin is one glance; typing an airport is 10 seconds and a spelling risk.

4. **Let the compact field expand into a real text input on focus.** `121 × 46px` → `364 × 64px`, with the label `From` appearing above a `330px` full-width input. **[LIVE]** — Itinera can keep dense, scannable summary fields at rest without them being hostile to type in. This is the single best structural idea on the site.

5. **Highlight the matched substring in autocomplete results.** `<span class="font-proximanova-semibold">Sing</span>apore, Singapore`. **[LIVE]** — The traveller can see *why* a result appeared, so a surprising rank (Lucknow for "sing") stops feeling like a bug.

6. **Give every result three levels of identity: city — country, airport name, IATA chip.** `Aalborg, Denmark` / `Aalborg` / `AAL` in a `42 × 20px` `#222222` chip. **[LIVE]** — Disambiguation without extra clicks, and the chip is the code the traveller will actually meet on their boarding pass and luggage tag.

7. **The swap pill between From and To.** `32 × 32px`, `border-radius: 9999px`, `background #E5E9F0`, `box-shadow: 0 1px 2px rgba(0,0,0,0.05)`, `aria-label="Swap origin and destination"`. **[LIVE]** — Return-trip reversal is a common mid-typing correction; a 32 px target in the gap between the two fields is findable without hunting a menu.

8. **Two months side by side, with half-pill month steppers on the calendar edge.** `30 × 64px`, `background #2275D3`, `border-radius: 30px 0 0 30px`, `aria-label="Next month"`. **[LIVE]** — A return trip spans a month boundary constantly. Two visible months answer "is it cheaper three days later, or next month?" without a navigation step, and the edge-mounted half-pill keeps the control out of the date grid.

9. **Reserve a fare slot under every date and require an explicit `Done`.** Each day cell is `47 × 50.4px` with a `47 × 14px` slot below the number, and the footer has `Clear dates` + `DONE`. **[LIVE, pattern only]** — The slot makes cheapest-fare-per-date a layout promise Itinera can actually keep (and should), and requiring `Done` means a half-picked range cannot fire a search. Copy the *commit step*; fill the *slot*.

10. **Write out the passenger age bands, and order classes cheapest-first with the current one selected.** `Adults / 12+ years old`, `Children / 2-11 years`, `Infants / 0-23 months`; Economy → Premium Economy → Business → Suites / First. **[LIVE]** — "Is my 11-year-old a child or an adult?" is answered in the control, and the default class is the honest default rather than the one with the best margin.

11. **Put a hard expiry on every offer, on the card.** A dark chip over the image reading `Ends 30 Dec`, alongside copy that names the promo code and the terms (*"Use code HOTEL8MPD … Till 31 Dec 26. T&Cs apply."*). **[LIVE]** — Urgency that survives being screenshotted, and terms the traveller can evaluate before clicking, which is also the honest way to run a promotion.

12. **Anchor the fare grid to a city and give it two exits.** `Featured fares from London` with an inline city switcher on the heading and `View all ›` on the right. **[LIVE]** — Fares are meaningless without a departure city; naming it, letting it be changed in place, and offering the full list covers "cheap from where I live" and "cheap to somewhere" in one module.

13. **One lightbox that picks country *and* language, with native-script duplicates.** `中国 - 简体中文`, `대한민국 - 한국어`, `ประเทศไทย - ภาษาไทย`, `Việt Nam - Tiếng Việt` — in a `740px` card whose body scrolls (`overflow-y: auto`, `scrollHeight 1400` vs `900`). **[LIVE]** — Half the point of localising is that a traveller recognises their own script; making them pick a country on screen one and a language on screen two loses it. Itinera is multi-market from day one, so the model matters more than the styling.

14. **Copy the fare-deal dropdown's ARIA for anything that filters.** That component is `role="listbox"` with `aria-label="Select origin city"` and `aria-activedescendant="city-option-1"`, and `Escape` closes it. **[LIVE]** — Proof the pattern is available in-house, and the exact template Itinera should apply to the booking widget's autocomplete instead of shipping it semantics-free (§5.1).

15. **Ship unproven changes behind an explicit opt-in with a visible chip.** `Try our new booking experience` + `BETA`. **[LIVE]** — Itinera is building a 10-minute seat hold and a combined flight/hotel/itinerary checkout; a self-service beta toggle lets the risky parts be exercised by willing travellers while the safe path keeps working.

---

## 7. (B) 10 flaws, and what a better product does

**1. The airport autocomplete is semantically empty and not keyboard-navigable.** **[LIVE, LIVE-flow]** `role="button"` on a text input; no `aria-expanded`/`aria-controls`/`aria-activedescendant`; no `role="listbox"`/`option`; no live region; `ArrowDown`/`ArrowUp` move nothing; `Enter` cannot select. *Better:* a real combobox — `role="combobox"` + `aria-expanded` + `aria-controls` on the input, `role="listbox"`/`role="option"` on the list, an active descendant driven by the arrow keys, `Escape` to close, `Enter` to commit, and an `aria-live="polite"` count of results. For Itinera this is a launch blocker, not a nice-to-have: airport selection is the first thing every traveller does.

**2. Errors are signalled by colour alone.** **[LIVE-flow]** Invalid fields get `border-color: #DC0202` and a red label — no message, no `role="alert"`, no `aria-invalid`, no `aria-describedby`. *Better:* keep the red border, then add a short text message under the field ("Choose a destination"), set `aria-invalid="true"` and `aria-describedby` to that message, announce it in a polite live region, and move focus to the first invalid field. A red outline is invisible to a colour-blind user and silent to a screen reader.

**3. The autocomplete's clear control is unreachable.** **[LIVE]** `div[aria-label="Clear search"]` with no `role` and no `tabindex`. *Better:* a `<button type="button">` with an accessible name and a ≥24 px target (`28 × 24px` at 375 px is barely there anyway), and clear it on `Escape` too.

**4. The calendar declares `role="grid"` without rows or cells, and day buttons are named by a bare number.** **[LIVE]** `"13"` — no month, no year, no selected state; no announcement when the month changes; `DONE` is 62 Tab presses away. *Better:* proper `grid`/`row`/`gridcell` structure, accessible names like "Sunday 13 December 2026" with `aria-selected`, a live region announcing the month on navigation, and a shortcut from the grid straight to the footer buttons.

**5. The calendar reserves a fare slot and ships it empty.** **[LIVE]** A `47 × 14px` div under every date, blank. Meanwhile there is no price signal anywhere before the results page. *Better:* either fill it — cheapest fare per date, with the calendar shading the cheap days — or delete it so the calendar is 14 px tighter per row. An empty reserved slot is a promise the interface makes and breaks.

**6. Two contrast failures in small text.** **[LIVE, computed]** The calendar weekday headers (`Sun`–`Sat`, `16px/600`) are `#999999` on white = **2.85:1** against a 4.5:1 requirement; the `BETA` chip is white on `#FF9F00` = **2.06:1** against a 4.5:1 requirement for its 11 px text. *Better:* take the weekday grey down to about `#595959` (≈7:1) or `#6B6B6B` (≈5.6:1), and put the beta chip on navy (`#00266B`, white text, 14:1) or a dark amber with dark text. The palette is not the problem — `#666666` at 5.74:1 already proves these greys can pass.

**7. Focus indicators are invisible on the navy header, and absent on one control.** **[LIVE]** `1px auto rgb(16,16,16)` on `#00266B` is ≈ 1.4:1; the locale button computes to `outline: 3px none`; the tab group mixes `#00266B`, `#FFFFFF` and `rgb(70,70,70)`. *Better:* one token, applied everywhere — a 2 px white spacer plus a 2 px accent ring (the widget's own field ring is already correct). Never rely on the UA default on a dark surface, and never leave `outline: none` without a replacement.

**8. Two tablists with the same five labels, drifting out of sync.** **[LIVE]** After a click, one set reported `aria-selected` on `BOOK TRIPS` and the other on `Manage booking`. *Better:* render one tablist; delete the other, or mark it `hidden`/`aria-hidden="true"` if it must stay in the DOM as a fallback. Duplicate interactive regions are worse than no region: a screen-reader user gets contradictory state.

**9. At 375 px the booking widget loses its dates, passengers and Search button.** **[LIVE]** The mobile card shows From/To and four secondary rows but no departure date, return date, passengers/class or `SEARCH`; the `Departure date` element exists at zero size and no visible Search button is rendered. *Better:* keep a single compact row visible on mobile — `Departure date · Return date · 1 adult · Economy` — so the default state is legible, then reveal the date and passenger pickers as bottom sheets (the pattern the site already uses for the airport picker, `fixed inset-x-0 bottom-0`). A traveller who sees From and To but no way to search assumes the site is broken.

**10. The airport list opens on 555 alphabetical entries with no recents, no popular, no grouping.** **[LIVE]** With an empty query the list is A Coruna, Aalborg, Aalesund, Aarhus, Aberdeen … through 555 rows in a `275px` window. *Better:* lead with **recent** airports from this device, then **popular from London**, then a country/region grouping with an A–Z jump index, and keep free-text search as the fast path. Nobody scrolls to "Zurich"; everybody has three airports they use.

**Also observed, smaller (worth fixing, not worth a paragraph):** the mobile menu's locale control breaks `ENGLISH` mid-word (`ENGLIS` / `H`); there is no skip-to-content link (15 Tab stops before content); the passengers steppers announce `"Increase Counter"` three times with no passenger type; the passengers panel is `role="dialog"` without `aria-modal` and contains an unstyled `button[aria-label="Dismiss"]` (`2px outset`, Arial 13.33 px, `16 × 6px`); the trip-type control's date fields are reached only after tabbing through four radios; and on the live page only `Plan travel` and `Flying with us` opened a mega-panel while `Travel info`, `PPS Club & KrisFlyer` and `Corporate` did not (see §8 — uncertain whether that is the site or the automation).

---

## 8. (C) 5 ways Singapore Airlines differs from typical airline sites — in a good way

**1. The booking widget explains itself instead of relying on labels.** *"Retrieve and view your booking details"*, *"Track real-time flight information"*, *"Available 48h to 1.5h before your flight"*, *"Departure date (Optional)"*, *"E.g. ABC123 or 1234567890123"*. **[LIVE]** Most airline widgets are five one-word tabs over unlabelled inputs, and every traveller relearns them from scratch. Here the interface answers the questions before they are asked — including the two that actually cost support calls: the check-in window, and the format of a booking reference.

**2. The booking field is a two-state component, not a form field.** At rest it is an `IATA code + city` block (`121 × 46px`, `LON` at `28px/700`); on focus it *is* a `364 × 64px` text input with a label. **[LIVE]** Almost every competitor picks one: a dense summary that is bad to type in, or an honest input that is ugly at rest. The expansion keeps the pre-search state scannable *and* the search state usable — which is exactly the tension Itinera inherits when a single widget has to start a flight search, a hotel search, and an itinerary.

**3. Localisation is country *and* language, in one place, in the traveller's own script.** `中国 - 简体中文`, `中國香港特別行政區 - 繁體中文`, `日本 - 日本語`, `대한민국 - 한국어`, `ประเทศไทย - ภาษาไทย`, `Việt Nam - Tiếng Việt`, `Deutschland - Deutsch`, `España - Español`, `Brasil - Português`. **[LIVE]** The common pattern is country-first with a language dropdown that defaults to English, which quietly tells a non-English speaker they are a second-class user. Listing the native script in the first screen signals the opposite.

**4. The calendar is a comparison surface, not a click target.** Two months at once, half-pill month steppers, a `47 × 14px` slot under every date reserved for that day's fare, and an explicit `Clear dates` / `DONE` commit. **[LIVE for the layout; UNVERIFIED for the fares, which are not rendered]** Airline calendars are usually a single month of tap-targets that fire a search the moment you touch a date. Even unfinished, this one is shaped around "compare, then commit" — which is the right model, and the model Itinera's budget-per-day itineraries need anyway.

**5. Merchandising and ancillaries state their terms in place, from named partners.** Each offer card carries a deadline chip (`Ends 30 Dec`), a promo code and "T&Cs apply" in the body copy; the footer names the partners (`KrisShop ↗`, `Pelago ↗`, `Kris+`, `Agent360`, `KrisConnect`) and the `WHERE WE FLY` column is real navigation (`From United Kingdom`, `Flights to Countries`, `Flights to cities`). **[LIVE]** The usual alternative is an undated promo carousel and a footnote that says "third parties may apply". Itinera is selling hotels and day-by-day plans alongside flights, so the honest-terms habit is not cosmetic — it is the thing that keeps a bundled booking trustworthy.

---

## 9. What I could not verify

1. **Whether the mega-menu exists for `Travel info`, `PPS Club & KrisFlyer` and `Corporate`.** Entering these items from the left, from above, and from a neighbouring item produced no panel, while `Plan travel` and `Flying with us` did open panels. Under automation the picker's open trigger was also inconsistent (see 2), so I cannot separate "the site has no panel here" from "the automation failed to trigger it". **[UNVERIFIED]**
2. **The reliability of the mega-menu's hover trigger under automation.** Opening it needed a genuine multi-step pointer path across the nav; a single move onto the item often did nothing, and moving between adjacent items could close the panel rather than switch it. This is very likely a Playwright mouse-move artefact, not a site defect, so I have not reported it as a flaw. **[UNVERIFIED]**
3. **The mobile booking flow after choosing both From and To** — specifically whether the departure date, return date, passengers/class and `SEARCH` controls appear at 375 px. Only the state with From filled and To empty was observed. **[UNVERIFIED]**
4. **Fares inside the calendar.** The per-date fare slot renders empty on the UK home page, so there is no per-date pricing, no fare-density shading and no "cheapest day" cue to evaluate. Range shading was not reached either (only a single departure date was set). **[UNVERIFIED]**
5. **The passenger-count ceiling and any party-composition rules.** The `+` controls were not driven to their maximum. **[UNVERIFIED]**
6. **Anything behind authentication.** No login, no KrisFlyer account area, no `Manage booking` retrieval, no `Check in` submission, no booking submitted, no personal data typed. The login panel was not opened. **[UNVERIFIED by design]**
7. **The new booking experience (BETA).** The opt-in checkbox was left unchecked, so nothing behind it was examined. **[UNVERIFIED]**
8. **Real behaviour with a screen reader.** The accessibility findings are derived from the live accessibility tree and the actual ARIA attributes on the live DOM, not from running NVDA/JAWS/VoiceOver. The ARIA facts are verified; the spoken experience is inferred. **[UNVERIFIED]**
9. **Contrast for text over the hero and offer photography.** Those backgrounds vary by image region; only the token-on-white and token-on-navy pairs were computed. **[UNVERIFIED]**
10. **The booking engine itself** (`/plan-travel/...` onward). Only the homepage widget was studied; what happens after `SEARCH` was not followed. **[UNVERIFIED]**
11. **Two cookie/consent surfaces.** A `dwc--SiaCookie__PopupEUTint` element exists in the DOM reading *"Your privacy on singaporeair.com … Accept essential cookies only / Accept all cookies"*, and a full-viewport `.loader-container` (`z-index: 9999`) is present with `pointer-events: none; visibility: hidden`. Neither was interacted with, and the consent surface never rendered visibly in my session, so its design is **[UNVERIFIED]**.

---

## 10. Notes for the Itinera build

Three things this study says about the product, not just the pixels.

**Itinera's booking widget has a harder job than SQ's, so it must be simpler per step.** SQ has one vertical (flights) and can afford a single dense row: trip type, two airports, two dates, passengers, Search. Itinera has three (flights, hotels, itineraries) plus a seat-hold checkout. The two transferable structural ideas are SQ's *expanding field* (dense at rest, real input on focus) and its *stacked mobile rows for secondary actions* — both of which let a three-vertical widget stay one screen on desktop and a legible list on mobile.

**The 10-minute seat hold needs the calendar's commit model, not its layout.** SQ's `Clear dates` + `DONE` is the right instinct: a choice is staged, then committed. A hold that starts on a stray tap would be a support problem and a trust problem; the hold should begin only on an explicit "Hold this seat for 10:00" action with a visible countdown in the same component.

**Ship the accessibility baseline before the polish.** The autocomplete needs proper combobox semantics, errors need text (not just `#DC0202`), and there needs to be one focus-ring token. These are cheap before launch and expensive after; SQ's own fare-deal dropdown is already the correct implementation to copy. SQ's visual craft — the rem-token grid, the four-radius scale, the single `shadow-md`, the 200/300/400 ms motion band, the Proxima Nova + Sigvar split — is worth borrowing wholesale, because it makes the interface feel calm without any motion or decoration doing the work.
