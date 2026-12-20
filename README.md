# Itinera

Full-stack travel planning and booking platform built with **NestJS 11 + MongoDB Atlas + Stripe** on the backend and **Next.js 16 App Router + TypeScript + Tailwind CSS v4** on the frontend.

Itinera brings flight booking, hotel booking, day-by-day itinerary planning, multi-currency budgeting, and travel stories into one connected workspace—with role-based moderation and administration built in.

---

## Core Features

- **Flights & Hotels:** Search, filter, and inspect flights (with IANA airport local times and seat maps) and hotels (with galleries, room availability windows, reviews, and moderator replies).
- **Transactional Holds & Checkout:** 10-minute seat/room-night inventory holds enforced via MongoDB transactions, Stripe Elements test-mode checkout, idempotent webhooks, policy snapshots, and tiered cancellation refunds.
- **Connected Itineraries & Budgets:** Day-by-day planner with city grouping, activities and photos, drag-and-keyboard reordering with optimistic version checks, multi-currency budget tracking with live FX display, booking attachment, PDF export, and public cloning.
- **Travel Stories & Community:** Public editorial feed, tags, likes, paginated comments, author showcase pages, favourites, and content reporting.
- **Moderator & Admin Workspaces:** Dedicated airline and hotel moderator portals (fleet/cabin scheduling, passenger CSV manifest, room/occupancy grids) plus an admin dashboard with analytics charts, account/provider management, report moderation, and audit logs.

---

## Architecture & Engineering Highlights

- **Backend (`backend/`):** NestJS 11, Mongoose 8, MongoDB replica-set transactions, Argon2id + dual `httpOnly` cookie JWT sessions (`ADR-0006`), MongoDB `media_blobs` upload persistence, `GET /api/health`, Swagger/OpenAPI (**120 paths**), Render Blueprint (`render.yaml`).
- **Frontend (`frontend/`):** Next.js 16 App Router (**50 routes**), React 19, TypeScript, Tailwind CSS v4 with semantic light/dark tokens (`frontend/DESIGN.md`), `shadcn/ui` + local Kibo UI ports, `openapi-typescript` generated types, same-origin BFF cookie proxy (`ADR-0008`), selective ISR (`ADR-0009`), WCAG 2.2 AA contrast & keyboard support.
- **Contract-first typing:** `docs/api/openapi.json` is exported from NestJS and consumed directly by `frontend/src/lib/api/schema.d.ts`.

---

## Local Setup

Requires **Node 26 LTS** (`.nvmrc`), a MongoDB replica-set cluster (e.g., MongoDB Atlas M0), and Stripe in **test mode**. Email delivery falls back to `backend/tmp/outbox/` when `MAIL_HOST` is blank.

### 1. Backend (`http://localhost:3000`)

```bash
cp .env.example backend/.env       # PowerShell: Copy-Item .env.example backend/.env
cd backend
npm install
npm run seed                       # idempotent reference data + admin + demo catalog
npm run start:dev                  # API at http://localhost:3000/api, Swagger at /api/docs
```

All environment variables are documented in [`.env.example`](.env.example).

### 2. Frontend (`http://localhost:3001`)

```bash
cd frontend
cp .env.example .env.local         # PowerShell: Copy-Item .env.example .env.local
npm install
npm run gen:api                    # generates src/lib/api/schema.d.ts from ../docs/api/openapi.json
npm run dev                        # runs http://localhost:3001, proxying /api/* and /uploads/* to :3000
```

See [`backend/README.md`](backend/README.md) and [`frontend/README.md`](frontend/README.md) for environment, Stripe CLI webhook forwarding, and seeding details.

---

## Verification Commands

### Backend (`cd backend`)
```bash
npm run lint                       # ESLint across src and test
npm run lint:oxlint                # Fast oxlint checks
npm run build                      # nest build
npm test                           # Unit suites (no database required)
npm run e2e:vertical               # Vertical integration slice
npm run test:e2e                   # Full HTTP E2E suites (in-memory replica set)
npm run export:openapi             # Regenerates docs/api/openapi.json
```

### Frontend (`cd frontend`)
```bash
npm run typecheck                  # next typegen && tsc --noEmit
npm run lint                       # ESLint (Next 16 + React 19 Compiler rules)
npm run lint:oxlint                # Fast oxlint checks
npm run lint:design                # Design-system token & motion guardrails
npm test                           # Vitest unit/component suites
npm run build                      # Next.js production build (Turbopack)
```

---

## Documentation

| Topic | File |
|---|---|
| Design system & tokens | [`frontend/DESIGN.md`](frontend/DESIGN.md) |
| Frontend routes & conventions | [`docs/frontend/routes.csv`](docs/frontend/routes.csv), [`docs/frontend-conventions.md`](docs/frontend-conventions.md) |
| API contract & conventions | [`docs/api/openapi.json`](docs/api/openapi.json), [`docs/api/endpoints.csv`](docs/api/endpoints.csv), [`docs/api-conventions.md`](docs/api-conventions.md) |
| Architecture Decision Records | [`docs/adr/README.md`](docs/adr/README.md) (`0001`–`0009`) |
| Domain glossary & design docs | [`GLOSSARY.md`](GLOSSARY.md), [`docs/design/`](docs/design/), [`docs/brand/README.md`](docs/brand/README.md) |

---

## Layout

```text
backend/              NestJS 11 + Mongoose 8 API, seed data, unit + E2E suites
frontend/             Next.js 16 App Router (Itinera UI), OpenAPI types, Vitest + Playwright
docs/
  adr/                Architecture Decision Records (0001..0009)
  api/                endpoints.csv and exported openapi.json (120 paths)
  brand/              Brand assets, build scripts, and usage guide
  design/             Data model, modules, and itinerary design notes
  frontend/           routes.csv (50 App Router routes)
  research/           Airline UX benchmark study & Itinera UX spec
.github/              CI workflow & PR template
render.yaml           Render Blueprint for backend API service
GLOSSARY.md  PRODUCT.md  .env.example
```

---

*Note: Originally started as a multi-person academic capstone where I led architecture and frontend engineering; forked into this standalone repository for solo product polish, bug fixes, and portfolio deployment.*
