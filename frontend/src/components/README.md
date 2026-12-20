# Shared components

## Kibo UI ports (`src/components/kibo`)

Local ports of [Kibo UI](https://www.kibo-ui.com) components, restyled to the
Itinera tokens. Port rather than install from the registry (`@kibo-ui` in
`components.json`) so motion, focus rings and semantic colours stay under our
control.

| Component | Use it for | Do not use it for |
|---|---|---|
| `KiboCalendar` | Single-date selection surfaces where `react-day-picker` defaults are enough. | Trip date ranges with custom disabled/holiday rules — compose `react-day-picker` directly. |
| `KiboChoicebox` | One choice out of 2–5 mutually exclusive options shown side by side (fare type, room type). | Long or async lists (use `KiboCombobox`), or boolean toggles (use `Checkbox`/`Switch`). |
| `KiboCombobox` | Filterable single selection over a known list (airports, cities, tags). | Free-text entry that needs validation or async search — use an `Input` + query. |
| `KiboDataTable` | Sortable/paginated tabular data with TanStack Table (bookings, notifications, admin queues). | Small fixed card grids; anything with card-in-card nesting (DESIGN.md ban 3). |
| `KiboDropzone` | Image/file upload with drag-and-drop (blog photos, hotel photos, activity images, airline logos). Pair with `ImageUploadField`'s `cropAspect` for fixed-aspect photos; omit it for logos that must stay uncropped. | Whole-form submission or anything that must work without JS. |
| `KiboImageZoom` | Accessible lightbox for single images and galleries. | Decorative images with no detail to inspect. |
| `KiboRating` | Star rating input or read-only score display. | Ratings that need fractional display precision beyond half-stars. |
| `KiboStatus` | Semantic status pill mapped to the status tokens. | Inline body copy with tone; keep colour on the pill, not the sentence. |
| `KiboTagsInput` | Free-form tag entry with chips (blog tags). | Selecting from a fixed taxonomy — use `KiboCombobox`. |

Any new catalog item should clear the DESIGN.md §6 bans before it is ported;
catalog demos with gradient text, looping marquee/ticker, glass blobs or
purple SaaS gradients are rejected rather than restyled.

`ImageUploadField` opts into a pre-upload crop dialog through its `cropAspect`
prop, built on the installed `react-easy-crop` package. Blog and hotel photos
use 3:2, activity images use 4:3, and airline logos omit the prop. Cropped
output stays PNG/JPEG, is capped at 4096px on the long edge, and is still
checked against the 5 MB upload limit.

## `design-lint` allowlist (`scripts/design-lint.mjs`)

These modules are exempt from one rule each, for the reason shown. Keep both
places in sync if the file moves.

| File | Rule | Reason |
|---|---|---|
| `src/lib/theme/theme-context.tsx` | raw-hex | `<meta name="theme-color">` cannot read a CSS custom property. |
| `src/app/layout.tsx` | raw-hex | Viewport `themeColor` for browser chrome / PWA. |
| `src/features/payments/stripe-payment-form.tsx` | raw-hex | Stripe Appearance tokens; computed CSS vars are read first, hex are fallbacks. |
| `src/features/home/cartographic-globe.tsx` | raw-hex | Canvas/SVG globe palette. |
| `src/components/shared/booking-qr-code.tsx` | raw-hex | QR matrix requires literal foreground/background colours. |
| `src/components/shared/itinera-logo.tsx` | raw-hex | Animated SVG logo geometry. |
| `src/features/blog/post-composer.tsx` | token-storage | Per-user draft autosave; never holds credentials. |
| `src/lib/format/money.ts` | currency-format | Canonical `formatMoney` implementation. |
| `src/components/shared/motion-primitives.tsx` | currency-format | `AnimatedMoney` formats its own NumberFlow output. |
