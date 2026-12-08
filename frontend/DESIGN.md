# DESIGN.md — Meridian Visual Design System (Milestone 2)

Visual world: **Warm Cartographic Editorial ("Meridian")** — tactile atlas paper, architectural hairlines, crisp editorial serif headlines (`Fraunces`), humanist geometric sans UI (`Plus Jakarta Sans`), and tabular monospaced coordinates (`JetBrains Mono`) reserved strictly for IATA airport codes, booking references, flight numbers, timestamps, and monetary amounts.

Owns: **P5 (Mohannad)** + **P1 (Sayed)** at Gate A (`GEN-14`, `GEN-15`, `GEN-16`, `GEN-17`).  
Feature branches **must never hardcode raw hex values** — consume semantic Tailwind v4 tokens (`bg-background`, `text-foreground`, `bg-card`, `bg-primary`, `bg-accent`, `border-border`, `text-muted-foreground`).

---

## 1. Color Tokens (WCAG 2.2 AA Contrast Verified)

### Light Theme (Linen Paper — Default)

| Role | Token | Hex | Contrast Pairing |
|---|---|---|---|
| Canvas ground (linen paper) | `--background` | `#F7F4EE` | Foreground `#171614` (> 15.1:1) |
| Crisp elevated card / sheet | `--card` | `#FFFEFA` | Card foreground `#171614` (> 16.5:1) |
| Subtle surface (header/bars/stub) | `--surface-subtle` | `#EFECE3` | Muted `#5C584F` (5.9:1 on `#EFECE3`) |
| Carbon ink (primary copy) | `--foreground` | `#171614` | Primary dark ink |
| Slate ink (secondary copy) | `--muted-foreground` | `#5C584F` | > 6.3:1 on `--background` & `--card` |
| Architectural hairline border | `--border` | `#DDD7CA` | Subtle 1px structural rules |
| Interactive control border | `--input` | `#8B8475` | 3.68:1 on `--card`, 3.38:1 on `--background` (WCAG 1.4.11) |
| Deep Atlas Pine (primary brand) | `--primary` | `#123C3B` | `#FFFEFA` (> 12.1:1) |
| Terracotta Vermilion (accent CTA) | `--accent` | `#BA4B23` | `#FFFEFA` (5.05:1) |
| Warm Sand (secondary fill) | `--secondary` | `#E6E0D3` | `#171614` (> 12.0:1) |
| Destructive / Alert Red | `--destructive` | `#B3261E` | `#FFFEFA` (> 5.6:1) |

### Dark Theme ("Obsidian Atlas" — `.dark`)

| Role | Token | Hex | Contrast Pairing |
|---|---|---|---|
| Canvas ground (obsidian charcoal) | `--background` | `#141311` | Foreground `#F4F0E8` (16.34:1) |
| Elevated card / sheet | `--card` | `#1C1A17` | Card foreground `#F4F0E8` (15.28:1) |
| Subtle surface (header/bars/stub) | `--surface-subtle` | `#26231E` | Muted `#ABA498` (6.33:1) |
| Warm parchment ink | `--foreground` | `#F4F0E8` | Primary light ink |
| Stone muted copy | `--muted-foreground` | `#ABA498` | 7.02:1 on `--card` |
| Architectural hairline border | `--border` | `#332F28` | Subtle 1px dark rules |
| Interactive control border | `--input` | `#787062` | 3.55:1 on `--card`, 3.80:1 on `--background` (WCAG 1.4.11) |
| Luminous Atlas Pine (primary) | `--primary` | `#4DA89E` | `#0C1C1B` (6.19:1 btn, 6.13:1 text) |
| Ember Terracotta (accent CTA/text) | `--accent` | `#E6774C` | `#141210` (6.32:1 btn, 5.88:1 text on card) |
| Dark Umber (secondary fill) | `--secondary` | `#2B2823` | `#F4F0E8` (> 13.0:1) |
| Destructive / Alert Red | `--destructive` | `#C93B32` | `#FFFEFA` (5.01:1) |

- **Theme persistence (`ACC-19` safe):** User preference (`light | dark | system`) persists strictly in the `meridian-theme` cookie via `ThemeProvider` and an inline pre-hydration `<head>` script — **zero** `localStorage` or `sessionStorage` writes, and zero SSR `cookies()` calls on ISR pages.

### Domain Status Tokens (GEN-11 bookings & HTL-08 occupancy)

- **Light:** Confirmed `#1B6B4A` on `#E6F3EC` (border `#B7DEC8`) · Pending `#9A5B13` on `#FDF3E3` (border `#ECCD99`) · Cancelled `#B3261E` on `#FCECEB` (border `#F0B9B6`)
- **Dark:** Confirmed `#5FD19E` on `#11291F` (border `#1F543D`) · Pending `#F2B866` on `#2A1F10` (border `#5C411A`) · Cancelled `#F2847E` on `#2E1514` (border `#662926`)

---

## 2. Typography

| Role | Font Family | CSS Variable | Usage Rules |
|---|---|---|---|
| Display headings | `Fraunces` | `--font-display` | Page titles (`h1`), editorial callouts (`-0.025em` tracking, optical serif, `font-semibold`). Max display `clamp(2.25rem, 4.5vw, 4.25rem)`. |
| UI & long-form prose | `Plus Jakarta Sans` | `--font-sans` | Navigation, forms, descriptions, tables, blog bodies (`65ch–72ch` comfortable line measure). |
| Coordinates & figures | `JetBrains Mono` | `--font-mono` | **Strictly** IATA codes (`CAI`, `JFK`), booking refs (`TRV-...`, `HB-...`), flight numbers, tabular timestamps, and minor-unit formatted money (`tabular-nums`). Never use monospace as faux-tech decoration on headings. |

---

## 3. Motion Tokens & Craft Rules

- **Curves (`globals.css`):**
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (entrances, menus, sheets, tabs)
  - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` (on-screen shifts)
  - `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` (sheets/drawers)
- **Tactile Feedback:** Buttons use `active:scale-[0.98]` and `150ms var(--ease-out)`. Hover transforms are strictly gated behind `@media (hover: hover) and (pointer: fine)` so touch taps never stick.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` replaces directional movement with quick opacity crossfades while preserving functional feedback.
- **Strict Bans (AI-slop prevention):**
  1. No eyebrow kickers / micro all-caps label pills stacked above every heading.
  2. No gradient text (`bg-clip-text`) or purple/indigo SaaS mesh blobs.
  3. No nested card-inside-card stacks or identical 3-up icon+heading+paragraph cards.
  4. No one-sided colored left border stripes (`border-l-4`) on alert boxes or cards.
  5. No emoji standing in for `@phosphor-icons/react` UI icons (regular UI strokes, duotone accents, fill active states; import from `/dist/ssr` inside Server Components).
  6. Zero `localStorage` or `sessionStorage` auth storage (`ACC-19`).
