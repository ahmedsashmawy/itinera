# ADR-0009: Next.js App Router Per-Route Rendering Strategy Matrix

- **Status:** Accepted
- **Date:** 07/12/2026
- **Owners:** P1 (Sayed — architecture), P5 (Mohannad — UI architecture `GEN-14`), all 8 lane owners
- **Requirements:** §9 Next.js Rendering Requirements, GEN-14, BLG-02, BLG-12, ITN-21, FLT-11, HTL-11

## Context

`Project_Description.md` §9 requires teams to apply distinct Next.js rendering strategies matched to each page's data freshness, SEO, and auth requirements rather than using one uniform strategy (e.g., turning the whole app into `"use client"` SPAs), and notes: *"Students must justify their rendering decisions during evaluation."*

## Decision

Every route in `docs/frontend/routes.csv` is locked to one of four explicit App Router strategies:

1. **ISR / Static Rendering (`export const revalidate = 60` + `generateMetadata`, cookie-free):**
   - Landing page `/` (featured public reference/curated entry), published blog detail `/blog/[id]`, public author page `/authors/[id]`, public itinerary detail `/itineraries/public/[id]`.
   - Justification: publicly cacheable content with strong SEO value; no user-specific cookies in initial HTML. Interactive widgets on these pages (likes, comments, clone/favourite buttons, report modal) mount as isolated **Client Components** inside the ISR shell.
2. **Dynamic SSR (`export const dynamic = 'force-dynamic'`, `serverApiFetch` with `cache: 'no-store'`):**
   - Flight/hotel searches and details (`/flights`, `/flights/[id]`, `/hotels`), blog listing/tag search (`/blog`, `/tags/[tag]`), public itinerary explore (`/itineraries/explore`), user booking and itinerary lists (`/bookings`, `/itineraries`), manifest/audit/bookings logs (`/moderator/airline/flights/[id]/bookings`, `/admin/bookings`, `/admin/audit-logs`).
   - Justification: search inventory (`available`, `room_nights`), booking states, and RBAC-protected read views depend on live transactional data or `httpOnly` session cookies that cannot be statically cached.
3. **Dynamic SSR + Client Islands (`SSR+Client`):**
   - Interactive workflows, auth/account forms, and moderation/analytics dashboards: `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/change-password`, `/profile`, `/notifications`, `/admin`, `/admin/accounts`, `/admin/moderators`, `/admin/providers`, `/admin/reports`, `/flights/book`, `/bookings/flights/[id]`, `/bookings/hotels/[id]`, `/hotels/[id]`, `/favourites`, `/moderator/**`, `/checkout/[type]/[bookingId]`, `/blog/mine`, `/blog/new`, `/blog/[id]/edit`, `/itineraries/new`, `/itineraries/[id]`, `/itineraries/[id]/edit`.
   - Justification: server validates auth session/ownership and preloads initial entities without loading flicker, while Client Islands handle RHF + Zod validation, Recharts analytics, `@dnd-kit` drag-and-drop, Stripe `PaymentElement`, date-range calendars, and multi-mutation optimism cleanly.
4. **Client Components (Interactive Islands Only):**
   - Like toggles, comment threads, report modals, favourite hearts, notification bell popover, seat selection SVG/grid, Stripe `PaymentElement`, drag-and-drop reorder list, and Recharts analytics widgets.

## Consequences

- Each teammate knows their exact Server vs Client Component boundary before writing code; PR reviews reject whole-page `"use client"` directives.
- `ISR` pages achieve fast TTFB and rich social/search metadata while keeping dynamic interactive controls (account menu, like toggles, comment threads, favourite toggle, clone button, report modal) fetched safely on client mount without breaking static caching.
- Every route entry in `docs/frontend/routes.csv` carries an explicit `rendering` column verified during PR review and evaluation.

## Alternatives rejected

- **Uniform CSR / `"use client"` pages:** Fails §9 directly, degrades SEO on public blog/author/itinerary pages, and exposes unnecessary loading waterfalls.
- **Full `SSR` on public detail pages (`/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`):** Loses CDN/edge caching benefits explicitly called out in the §9 table.

## References

- `docs/requirements/Project Description Markdown/Project_Description.md` §9
- `docs/frontend/routes.csv`
- `docs/PLAN_M2.md`, `docs/frontend-conventions.md`
