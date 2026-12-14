# Travel Planning & Booking Platform

Full-stack travel platform for Software Project I (Winter 2026): **NestJS 11 + MongoDB Atlas** backend (Milestone 1 — complete) and **Next.js 16 App Router + TypeScript + Tailwind CSS v4** frontend (Milestone 2 — Gate A complete, Meridian design system).

| | |
|---|---|
| Team | 8 members (`P1`–`P8`), Sayed (`P1`) leads |
| M1 — backend | Completed (`104` mandatory = `169` pts, `11` bonus = `21` pts, `120` OpenAPI paths) |
| M2 — frontend | Deadline Friday **11/12/2026** (`50` App Router routes across `P1`–`P8`, Vercel + Render deploy) |

**State:**
- **Backend (`backend/`):** All 104 mandatory + 11 bonus requirements implemented and verified (lint, build, 38 unit suites / 333 tests, 35 E2E suites / 468 tests), MongoDB `media_blobs` upload fallback, `GET /api/health`, Render Blueprint (`render.yaml`), and exported OpenAPI contract ([`docs/api/openapi.json`](docs/api/openapi.json)).
- **Frontend (`frontend/`):** Gate A foundation complete with Meridian tokens ([`frontend/DESIGN.md`](frontend/DESIGN.md)), `shadcn/ui` + 9 Kibo UI widgets, `openapi-typescript` generated schema, same-origin cookie proxy + SSR forwarding (`ADR-0008`), landing page `/`, and all auth/account workflows. Per-member lane plans live in [`docs/plan-m2/`](docs/plan-m2/README.md).

---

## Where the truth lives

| Question | File |
|---|---|
| What must be built | [`docs/requirements/Requirements.xlsx`](docs/requirements/Requirements.xlsx) — authoritative under §14 |
| Brief (markdown conversion) | [`docs/requirements/Project Description Markdown/Project_Description.md`](docs/requirements/Project%20Description%20Markdown/Project_Description.md) |
| Backend contract & routes | [`docs/PLAN.md`](docs/PLAN.md), [`docs/api/endpoints.csv`](docs/api/endpoints.csv), [`docs/api/openapi.json`](docs/api/openapi.json), [`docs/api-conventions.md`](docs/api-conventions.md) |
| Frontend M2 plan & routes | [`docs/PLAN_M2.md`](docs/PLAN_M2.md), [`docs/frontend/routes.csv`](docs/frontend/routes.csv), [`docs/frontend-conventions.md`](docs/frontend-conventions.md), [`frontend/DESIGN.md`](frontend/DESIGN.md) |
| M2 teammate lane briefs | [`docs/plan-m2/P1.md`](docs/plan-m2/P1.md) … [`P8.md`](docs/plan-m2/P8.md), mapped in [`docs/plan-m2/README.md`](docs/plan-m2/README.md) |
| M1 teammate lane briefs | [`docs/plan/P1.md`](docs/plan/P1.md) … [`P8.md`](docs/plan/P8.md), mapped in [`docs/plan/README.md`](docs/plan/README.md) |
| Architecture decisions & glossary | [`GLOSSARY.md`](GLOSSARY.md), [`docs/adr/README.md`](docs/adr/README.md) (ADRs `0001`–`0009`), [`docs/design/modules.md`](docs/design/modules.md) |

---

## Local Setup (Backend + Frontend)

Requires Node **26 LTS** (pinned in [`.nvmrc`](.nvmrc) and both `package.json` `engines`; run `nvm use` in the repository root), a free **Atlas M0** replica-set cluster, and Stripe in **test mode**. Mail falls back to `backend/tmp/outbox/` when `MAIL_HOST` is blank.

### 1. Start the Backend (`http://localhost:3000`)

```bash
git clone <repository-url> && cd Project
cp .env.example backend/.env       # PowerShell: Copy-Item .env.example backend/.env
cd backend
npm install
npm run seed                       # idempotent reference data + admin + demo catalog
npm run seed:eval -- --date 2026-12-14   # seed the date-driven evaluation dataset (PLATFORM_CURRENCY=EGP)
npm run seed:reset -- --date 2026-12-14  # reset and re-apply that evaluation dataset
npm run start:dev                  # API at http://localhost:3000/api, Swagger at /api/docs
```

All 27 backend environment variables live in [`.env.example`](.env.example). Notice `CORS_ORIGIN=http://localhost:3001,http://localhost:3000` allows both Swagger and the local Next.js origin. For evaluation runs, `npm run seed:eval -- --date 2026-12-14` seeds the dated evaluation dataset (`PLATFORM_CURRENCY=EGP`); `npm run seed:reset -- --date 2026-12-14` resets and re-applies it.

### 2. Start the Frontend (`http://localhost:3001`)

```bash
cd frontend
cp .env.example .env.local         # PowerShell: Copy-Item .env.example .env.local
npm install
npm run gen:api                    # generates src/lib/api/schema.d.ts from ../docs/api/openapi.json
npm run dev                        # runs http://localhost:3001, proxying /api/* and /uploads/* to :3000
```

See [`backend/README.md`](backend/README.md) and [`frontend/README.md`](frontend/README.md) for detailed env var, Stripe CLI (`stripe listen --forward-to localhost:3000/api/payments/webhook`), seeding (`--reset-admin`), and troubleshooting notes.

---

## Verification Commands

### Backend (`cd backend`)
```bash
npm run lint                       # ESLint across src and test
npm run build                      # nest build
npm test                           # unit suites (no database required)
npm run e2e:vertical               # vertical integration slice against travel_e2e
npm run test:e2e                   # full HTTP E2E suites (in-memory replica set)
npm run export:openapi             # regenerates docs/api/openapi.json
```

### Frontend (`cd frontend`)
```bash
npm run typecheck                  # next typegen && tsc --noEmit
npm run lint                       # eslint . (Next 16 + React 19 Compiler rules)
npm test                           # vitest run
npm run build                      # next build (Turbopack)
```

### Milestone 2 Issue Generation
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/open-m2-issues.ps1 -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/open-m2-issues.ps1 -DryRun -Bonus
```

---

## Milestone 2 Gates & Cloud Deployment (§7.3)

| When | Milestone / Gate |
|---|---|
| Mon **07/12 22:00** | **Gate A** — `frontend/` scaffold, `DESIGN.md`, `ui/` + Kibo UI, proxy & cookie helpers, auth/profile, shared UX & checkout components |
| Tue **08/12 18:00** | **Gate B** — Playwright vertical slice green on `develop` |
| Thu **10/12 12:00** | Mandatory cut-off across all 50 routes (then §5 cut ladder if behind) |
| Thu **10/12 18:00** | Bonus cut-off (unlocked per lane after mandatory Playwright passes) |
| Thu **10/12 22:00** | Release candidate (`v2.0-rc`) + Render + Vercel live rehearsal |
| Fri **11/12** | Fixes only, `develop -> main` merge commit, final submission |

- **Cloud Hosting:** Root [`render.yaml`](render.yaml) configures the NestJS Web Service (`rootDir: backend`, `healthCheckPath: /api/health`, MongoDB `media_blobs` upload persistence across restarts) and [`frontend/vercel.json`](frontend/vercel.json) configures Vercel security headers alongside Next.js `rewrites()` (`BACKEND_INTERNAL_URL`) so `httpOnly` `SameSite=Lax` cookies remain same-origin in production.

---

## Team Workflow & Git Hygiene

- Start from the latest `develop` and branch `feature/M2-<ID>-<description>` (or `fix/M2-<ID>-<description>`). Never push directly to `develop` or `main`.
- Open PRs against `develop` using [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md); Sayed reviews all PRs, and Mohannad (`P5`) reviews Sayed's PRs.
- Append one concise entry per AI-assisted change to [`AI_PROMPTS.txt`](AI_PROMPTS.txt) following §11.1 (never paste secrets, passwords, tokens, or URIs).

---

## Layout

```text
backend/              NestJS 11 + Mongoose 8 API, seed data/images, unit + E2E suites
frontend/             Next.js 16 App Router (Meridian UI), OpenAPI types, Vite/Vitest
docs/
  api/                endpoints.csv and exported openapi.json (120 paths)
  frontend/           routes.csv (50 M2 App Router routes)
  plan-m2/            M2 per-member lane specs (P1..P8 + README)
  plan/               M1 per-member lane specs (P1..P8 + README)
  adr/                Architecture Decision Records 0001..0009
  design/             data-model.md, modules.md, itineraries.md, gap-report.md
  requirements/       Requirements.xlsx, Project Description PDF & Markdown
scripts/              open-issues.ps1 (M1) & open-m2-issues.ps1 (M2)
.github/              CI workflow & PR template
.agents/skills/       Installed agent engineering/design skills
render.yaml           Render Blueprint for backend API service
GLOSSARY.md  AI_PROMPTS.txt  .env.example
```
