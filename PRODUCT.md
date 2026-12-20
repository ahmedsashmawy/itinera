# Product

## Platform

web

## Users

- **Guest** — unauthenticated visitor. Searches flights and hotels, inspects options, and browses public blog posts and public itineraries. Every restricted action requires signing in.
- **Registered user (traveler)** — the primary audience. Manages a profile and preferences; searches and books flights and hotels; manages bookings (hold, pay, cancel); builds day-by-day itineraries with budgets; publishes or clones public itineraries; writes blog posts, comments, and likes; submits eligible hotel reviews; reports content.
- **Airline moderator** — manages one assigned airline: profile, flights, cabin inventory, prices, baggage rules, cancellation policies, and booking manifests.
- **Hotel moderator** — manages one assigned hotel: profile, rooms, availability windows, prices, policies, and reservations.
- **Administrator** — supervises accounts: creates moderator accounts, suspends/reactivates users and moderators, inspects bookings, handles reports, moderates content, and reviews audit logs.
- **System / automated services** — payment confirmation, inventory-hold expiry, notifications, exchange-rate retrieval, booking-state updates, and audit logging.

## Product Purpose

One web platform that integrates flight booking, hotel booking, itinerary planning, budgeting, and travel-content sharing into a single coherent system. Travelers plan and book a whole trip in one place; moderators maintain their provider's inventory and policies; administrators supervise people and content.

## Positioning

**Bookings and itinerary planning are one connected workspace, not two.** Booked flights and stays attach to the same day-by-day plan that holds activities, transport costs, and multi-currency budget entries, so a trip's schedule and its costs live together while inventory is held and paid for. Around that, the platform enforces exact domain state — five booking statuses with a fixed transition set, ten-minute inventory holds, cancellation tiers, and role/ownership boundaries.

## Capabilities and Constraints

- **Roles and authorization:** four user-facing roles plus automated services; role-based access control, ownership checks, and moderator-to-one-provider binding.
- **Bookings:** two kinds (flight, hotel). Statuses are **Pending Payment, Confirmed, Completed, Expired, Cancelled**, with transitions Pending Payment → Confirmed, Pending Payment → Expired, Confirmed → Completed, Confirmed → Cancelled. A **hold** is a state of a booking, not a separate entity.
- **Inventory:** seat and room-night capacity; ten-minute holds while details are entered; hotel availability windows and blocked ranges (with reason) defined by moderators.
- **Money:** a single **platform currency** for all flight/hotel prices, payments, and refunds; itinerary budgets and transport costs use their own currencies from the supported list (anything else is rejected with `INVALID_CURRENCY`). Cancellation refunds use the provider's cancellation tiers.
- **Accounts:** suspended accounts cannot log in but keep bookings and visible content; deactivated accounts are hidden and refused while Confirmed upcoming bookings exist; deactivated providers are hidden and unbookable but keep existing Confirmed bookings valid.
- **Content and moderation:** itineraries are private by default and read-only when public; blog posts, comments, likes, reviews, content reports, hidden-vs-deleted content, and audit logs. Interaction score orders search results but is never shown to users.
- **Notifications:** in-app notifications are core; email notifications are optional and never block core flows.
- **Frontend constraints:** feature code consumes semantic Tailwind v4 tokens from `frontend/DESIGN.md` (no hardcoded raw hex values). Zero `localStorage`/`sessionStorage` auth storage; theme preference persists in the `itinera-theme` cookie.

## Brand Commitments

- **Name:** Itinera.
- **Logo:** wordmark and "i" symbol in `docs/brand/` (sources, build scripts, usage rules in `docs/brand/README.md`); production files in `frontend/public/brand/`.
- **Visual world:** navy `#1E3A8A` and booking orange `#EA580C`, Schibsted Grotesk / Onest / JetBrains Mono, documented in `frontend/DESIGN.md`.
- **Theme cookie:** `itinera-theme`.

## Evidence on Hand

- `docs/api/openapi.json` — exported backend contract (120 paths); `docs/api/endpoints.csv`, `docs/api-conventions.md`.
- `GLOSSARY.md` — fixed domain terminology (account/booking/supply/planning/state vocabulary).
- `docs/adr/` (ADRs 0001–0009), `docs/design/` (data model, modules, itineraries).
- `frontend/DESIGN.md` — Itinera visual and interaction system (tokens, typography, pickers, motion, bans).
- `docs/research/airline-study/` — JAL, Qatar Airways and Singapore Airlines UX studies and the Itinera UX spec derived from them.
- Seeded reference data and demo catalog in `backend/` (countries, cities, airports, attractions, currencies, admin, demo flights/hotels).

**Absences future work must not fabricate:** no real customers, testimonials, press, partnerships, benchmarks, or production usage metrics; no real payments (Stripe test mode only); no external brand assets beyond the Itinera logo in `docs/brand/`.

## Product Principles

1. **Domain state is exact, not approximate.** Booking statuses, transitions, holds, refunds, availability, currency rules, and ownership are enforced precisely — including edge cases (suspension vs deactivation, hidden vs deleted).
2. **Roles shape every surface.** A guest, traveler, moderator, and admin see materially different things; design each surface around who is looking and what they may do.
3. **Craft is part of the product.** Visual and interaction quality are pursued within the domain's real rules rather than as decoration.
4. **"Done" includes access and predictability.** Accessibility and consistent, predictable interface behavior are built into every feature, not deferred to a later polish pass.

## Accessibility & Inclusion

WCAG 2.2 AA is a baseline standard for the frontend, including verified color-contrast pairings in both light and dark themes, visible focus states, and reduced-motion handling.
