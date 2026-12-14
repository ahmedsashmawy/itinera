# DESIGN.md — Itinera Visual & Interaction System (Milestone 2)

Itinera is one trip workspace: flights, stays, a day-by-day plan and its budget. The interface borrows the confidence of a flag-carrier booking site (navy, one hot orange, generous search surface) and fixes what those sites get wrong (see `docs/research/airline-study/00-itinera-ux-spec.md`).

**Feature branches never hardcode hex values.** Use the semantic Tailwind tokens below. Brand assets and their rules live in `docs/brand/README.md`.

---

## 1. Colour

Navy carries trust and structure; orange marks the one thing to do next (book, search, pay) and the route motif from the logo. Everything else is slate.

| Role | Token | Light | Dark | Verified pairing |
|---|---|---|---|---|
| Canvas | `background` | `#F8FAFC` | `#0F172A` | foreground 17.1:1 both |
| Card / popover | `card`, `popover` | `#FFFFFF` | `#111827` | |
| Quiet surface (bars, hovers, stubs) | `surface-subtle`, `muted` | `#EEF2F7` | `#1A2333` | muted ink 6.7:1 / 11.9:1 |
| Ink | `foreground` | `#0F172A` | `#F8FAFC` | |
| Secondary ink | `muted-foreground` | `#475569` | `#CBD5E1` | 7.2:1 / 11.9:1 |
| Hairline | `border` | `#DCE3EC` | `#2A3648` | decorative only |
| Control border | `input` | `#64748B` | `#64748B` | 4.8:1 / 3.7:1 (≥3:1, WCAG 1.4.11) |
| Brand / primary action | `primary` (+`primary-hover`) | `#1E3A8A` | `#60A5FA` | on-primary 10.4:1 / 7.0:1 |
| Commit action (Search, Book, Pay) | `accent` (+`accent-hover`) | `#EA580C` | `#FB923C` | **navy ink** `#0F172A` 5.0:1 / 7.9:1 — never white text |
| Orange as text / icon | `accent-strong` | `#C2410C` | `#FB923C` | 5.2:1 on card / 7.8:1 |
| Destructive | `destructive` | `#B91C1C` | `#F87171` | white 6.5:1 / navy 6.5:1 |
| Focus ring | `ring` | `#1E3A8A` | `#60A5FA` | |
| Hero band | `hero`, `hero-deep`, `hero-foreground`, `hero-muted` | `#1E3A8A` `#172F70` `#FFF` `#BFDBFE` | same | hero-muted 7.3:1 |
| Route motif | `route`, `route-on-hero` | `#EA580C`, `#FB923C` | `#FB923C` | decorative strokes |
| Logo | `brand-ink`, `brand-route` | `#1E3A8A`, `#EA580C` | `#F8FAFC`, `#FB923C` | |

Status (booking states, occupancy): `status-confirmed`, `status-pending`, `status-danger`, each with `-bg` and `-border`. All pass 5.3:1 or better in both themes.

**Rules**
- One accent action per view. If two things are orange, one of them is wrong.
- Orange text only via `text-accent-strong`; `text-accent` is for icons and strokes on light backgrounds.
- Theme preference lives in the `itinera-theme` cookie (`light | dark | system`), never `localStorage` (`ACC-19`).
- **Stripe Elements exception:** `features/payments/stripe-payment-form.tsx` carries resolved hex fallbacks because Stripe's iframe cannot read `var(...)`. Every value is read from the live CSS token first (`cssVar('--token', fallback)`), so the literals are a pre-hydration fallback, not a second source of truth. If a token changes, update both the CSS token and this fallback.

## 2. Type

| Role | Family | Token | Use |
|---|---|---|---|
| Display | Schibsted Grotesk (variable) | `font-display` | h1–h3, prices, section titles. `-0.02em` tracking, weight 600–700. |
| UI and reading | Onest (variable) | `font-sans` | Everything else. Body 16 px / 1.5. Long text 65–72ch. |
| Codes | JetBrains Mono | `font-mono` | IATA codes, booking refs, flight numbers, times in tables, money in tables. Always `tabular-nums`. Never decoration. |

Scale (px): 12 · 14 · 16 · 18 · 20 · 24 · 30 · 36 · 48 · clamp(40, 5vw, 60) for the home h1. Labels 12–14 medium; never below 12.

The wordmark is set in Figtree 700 (logo only; never use Figtree in the UI).

## 3. Space, layout, shape

- **Container:** `max-w-[1200px]` content with `px-4 sm:px-6 lg:px-8`. Wide surfaces (results with filters) may use 1280.
- **Rhythm:** 4 px base. Section gap 64 (desktop) / 40 (mobile); block gap 24; inside a card 16; inside a control 8–12.
- **Radii:** `rounded-md` 8 (buttons, chips), `rounded-lg` 12 (inputs, picker fields), `rounded-xl` 16 (cards, popovers, sheets), `rounded-2xl` 20 (major panels, hero surfaces), `rounded-full` (avatars, steppers). Nothing else.
- **Elevation:** `shadow-card` resting, `shadow-lift` hover (pointer devices only), `shadow-pop` popovers and the search bar, `shadow-dock` sticky bars.
- **Touch:** every target ≥ 44×44 on touch; 40 minimum visible height on desktop controls.
- **Breakpoints verified:** 390, 768, 1280. Phones get bottom sheets; ≥ 640 gets popovers.
- **Images:** 3:2 cards, 16:9 heroes, 1:1 avatars; always fixed aspect boxes (zero CLS).

## 4. Inputs: pick, don't type

Users should pick from menus wherever the answer comes from a known list. Typing is for names, free text and search.

| Need | Component (`src/components/pickers/`) | Never |
|---|---|---|
| Airport | `AirportPicker` (search + recents + region browse, keyboard listbox) | free text IATA |
| Date range | `DateRangePicker` (two months, nights count, Reset/Done) | two `type="date"` |
| Single date / DOB | `DatePicker` (month+year menus for DOB) | `type="date"` |
| Travellers + cabin | `TravellersPicker` (steppers with rules, cabin cards) | number inputs |
| Small counts | `Stepper` (− / value / +, spinbutton semantics) | `type="number"` for 0–20 |
| Country / city | `CountryPicker`, `CityPicker` (flags, search) | free text |
| Phone | `PhoneField` (country menu + national number) | one raw text box |

All pickers open through `PickerSurface` and use `PickerField` as the trigger: label always visible, value is the biggest text, a hint line underneath, the whole field is a button. Escape and outside clicks close; focus returns to the trigger; the next field in a chain opens automatically (From → To → Dates → Travellers).

## 5. Motion (applied after UI/UX is final)

- Curves: `--ease-out` (enter, menus, sheets), `--ease-in-out` (on-screen moves), `--ease-drawer` (sheets).
- Durations: 150 press/hover, 190 popover in / 140 out, 250 sheets, never above 400 for UI.
- `motion` only through `m.*` under the root `LazyMotion`.
- `prefers-reduced-motion`: movement becomes a short crossfade; nothing loops.
- Hover effects only under `(hover: hover) and (pointer: fine)`.
- Animated Lucide icons via AnimateIcons (`src/components/icons`) wherever an icon reacts to an action (copy, like, share, search, menu, notifications).
- **Release gate (F21):** production timing (Lighthouse against a production build) is measured at release, not on `next dev`. Dev-mode compile and HMR overhead makes dev timings meaningless.

## 6. Bans

1. No eyebrow kicker pills above headings; no all-caps micro labels.
2. No gradient text, glass blobs, purple/indigo SaaS gradients.
3. No card inside a card; no identical 3-up icon/heading/paragraph rows.
4. No coloured left-border stripes on alerts or cards.
5. No emoji as icons. Lucide (`lucide-react`) or AnimateIcons (`src/components/icons`).
6. No placeholder-as-label; no disabled submit without saying why.
7. No raw UTC times: airport times show in the airport's IANA zone with a label (`GEN-06`). Money always through `formatMoney` (`PAY-04`).
8. No tokens in `localStorage` / `sessionStorage` (`ACC-19`).
