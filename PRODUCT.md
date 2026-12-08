# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Guest** — unauthenticated visitor. Searches flights and hotels, inspects options, and browses public blog posts and public itineraries. Every restricted action requires signing in.
- **Registered user (traveler)** — the primary audience. Manages a profile and preferences; searches and books flights and hotels; manages bookings (hold, pay, cancel); builds day-by-day itineraries with budgets; publishes or clones public itineraries; writes blog posts, comments, and likes; submits eligible hotel reviews; reports content.
- **Airline moderator** — manages exactly one assigned airline: profile, flights, cabin inventory, prices, baggage rules, cancellation policies, and its booking information.
- **Hotel moderator** — manages exactly one assigned hotel: profile, rooms, availability windows, prices, policies, and reservations.
- **Administrator** — supervises accounts: creates moderator accounts, suspends/reactivates users and moderators, inspects bookings, handles reports, moderates content, and reviews audit logs.
- **System / automated services** — payment confirmation, inventory-hold expiry, notifications, exchange-rate retrieval, booking-state updates, and audit logging.

## Product Purpose

One web platform that integrates flight booking, hotel booking, itinerary planning, budgeting, and travel-content sharing into a single coherent system. Travelers plan and book a whole trip in one place; moderators maintain their provider's inventory and policies; administrators supervise people and content.

This is a graded university course deliverable (Software Project I, Winter 2026). Success means the official requirements workbook is fulfilled and the milestone gates are passed, with design craft as a deliberate differentiator for grading and the live demo — not commercial launch or real-world adoption.

## Positioning

The mechanism a neighboring product could not copy without rebuilding its core: **bookings and itinerary planning are one connected workspace, not two**. Booked flights and stays attach to the same day-by-day plan that holds activities, transport costs, and multi-currency budget entries, so a trip's schedule and its costs live together while inventory is held and paid for. Around that, the platform enforces exact domain state — five booking statuses with a fixed transition set, ten-minute inventory holds, cancellation tiers, and role/ownership boundaries.

## Operating Context

- Course project under Dr. Nada Sharaf and a TA team at the German International University, Faculty of Informatics and Computer Science.
- Eight-person team (`P1`–`P8`, Sayed `P1` leads); each member owns a named lane across two milestones. Work is tracked with Git/GitHub (feature branches, PRs against `develop`, one reviewer per PR) and requirement IDs (`ACC-…`, `FLT-…`, `HTL-…`, `PAY-…`, `ITN-…`, `BLG-…`, `GEN-…`) referenced in issues, PRs, commits, and API docs.
- The official Excel requirements workbook is authoritative and integral to the brief.
- Milestone 1 (backend, NestJS + MongoDB Atlas + OpenAPI) is complete; Milestone 2 (Next.js frontend) is in progress with published deadlines and gates (Gate A/B, mandatory and bonus cut-offs, release candidate, final submission).
- Deployed to cloud hosting: NestJS on Render (`render.yaml`, health check `/api/health`), Next.js on Vercel (`frontend/vercel.json`), shared MongoDB Atlas database.
- Mail falls back to a local outbox; Stripe is used in test mode.

## Capabilities and Constraints

- **Roles and authorization:** four user-facing roles plus automated services; role-based access control, ownership checks, and moderator-to-one-provider binding are mandatory.
- **Bookings:** exactly two kinds (flight, hotel). The only statuses are **Pending Payment, Confirmed, Completed, Expired, Cancelled**, and the only transitions are Pending Payment → Confirmed, Pending Payment → Expired, Confirmed → Completed, Confirmed → Cancelled. A **hold** is a state of a booking, not a separate entity.
- **Inventory:** seat and room-night capacity; ten-minute holds while details are entered; hotel availability windows and blocked ranges (with reason) defined by moderators.
- **Money:** a single **platform currency** for all flight/hotel prices, payments, and refunds; itinerary budgets and transport costs use their own currencies from the supported list (currencies present in `Countries.csv`; anything else is rejected with `INVALID_CURRENCY`). Cancellation refunds use the provider's cancellation tiers.
- **Accounts:** suspended accounts cannot log in but keep bookings and visible content; deactivated accounts are hidden and refused while Confirmed upcoming bookings exist; deactivated providers are hidden and unbookable but keep existing Confirmed bookings valid.
- **Content and moderation:** itineraries are private by default and read-only when public; blog posts, comments, likes, reviews, content reports, hidden-vs-deleted content, and audit logs. Interaction score orders search results but is never shown to users.
- **Notifications:** in-app notifications are mandatory; email notifications are an optional bonus and never a dependency of a mandatory flow.
- **Frontend constraints:** feature branches must never hardcode raw hex values — they consume semantic Tailwind v4 tokens. Zero `localStorage`/`sessionStorage` auth storage (`ACC-19`); theme preference persists in the `meridian-theme` cookie.
- **Undecided:** the product name and the incumbent visual world are provisional (see Brand Commitments).

## Brand Commitments

No binding brand commitments were established. The user confirmed that **neither the incumbent name nor the incumbent visual world is fixed**:

- The product currently ships under the name **"Meridian"** — a working name, open to change.
- The incumbent visual world, "Warm Cartographic Editorial (Meridian)", is documented in `frontend/DESIGN.md` — treat it as an incumbent to preserve or replace by decision, not as a locked identity.
- There are no externally supplied logos, brand assets, or legal identity constraints on file.

## Evidence on Hand

- `docs/requirements/Requirements.xlsx` — authoritative mandatory + bonus requirements with IDs (per §14).
- `docs/requirements/Project Description Markdown/Project_Description.md` — the brief in markdown; the requirements workbook is integral and authoritative.
- `docs/api/openapi.json` — exported backend contract (120 paths); `docs/api/endpoints.csv`, `docs/api-conventions.md`.
- `docs/PLAN.md`, `docs/PLAN_M2.md`, `docs/plan*/P1…P8.md` — milestone and per-member lane specs.
- `GLOSSARY.md` — fixed domain terminology (account/booking/supply/planning/state vocabulary).
- `docs/adr/` (ADRs 0001–0009), `docs/design/` (data model, modules, itineraries, gap report).
- `frontend/DESIGN.md` — incumbent visual system (tokens, typography, motion rules, AI-slop bans).
- Seeded reference data and demo catalog in `backend/` (countries, cities, airports, attractions, currencies, admin, demo flights/hotels).

**Absences future work must not fabricate:** no real customers, testimonials, press, partnerships, benchmarks, or production usage metrics; no real payments (Stripe test mode only); no external brand or logo assets.

## Product Principles

1. **The workbook is the source of truth.** Requirements and their IDs are authoritative; keep work traceable to them, and prioritize mandatory requirements over bonus features.
2. **Domain state is exact, not approximate.** Booking statuses, transitions, holds, refunds, availability, currency rules, and ownership are specified precisely and must be enforced precisely — including on the edge cases (suspension vs deactivation, hidden vs deleted).
3. **Roles shape every surface.** A guest, traveler, moderator, and admin see materially different things; design and build each surface around who is looking and what they may do.
4. **Craft is part of the grade.** Visual and interaction quality is a deliberate differentiator for grading and the live demo, pursued within the domain's real rules rather than as decoration.
5. **"Done" includes access and predictability.** Accessibility and consistent, predictable interface behavior are part of finishing a feature, not a later polish pass.

## Accessibility & Inclusion

WCAG 2.2 AA is a stated requirement for the frontend, including verified color-contrast pairings in both light and dark themes, visible focus states, and reduced-motion handling.
