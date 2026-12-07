# Frontend (Milestone 2 — Meridian)

Next.js 16 (App Router + TypeScript + Tailwind CSS v4) client for the Travel Planning & Booking Platform.

## Local Setup

```bash
cp .env.example .env.local
npm install
npm run gen:api   # generates src/lib/api/schema.d.ts from ../docs/api/openapi.json
npm run dev       # runs on http://localhost:3001, proxying /api/* and /uploads/* to :3000
```

## Architecture & Team Contracts

- **Contract docs:** Read [`../docs/PLAN_M2.md`](../docs/PLAN_M2.md), [`../docs/plan-m2/README.md`](../docs/plan-m2/README.md), [`../docs/frontend-conventions.md`](../docs/frontend-conventions.md), [`../docs/frontend/routes.csv`](../docs/frontend/routes.csv), and [`DESIGN.md`](DESIGN.md) before adding routes.
- **Same-origin cookie proxy ([ADR-0008](../docs/adr/0008-nextjs-bff-cookie-forwarding.md)):** Browser calls use relative `/api/...` (`apiFetch` / `apiClient`). Server Components (`SSR`) forward cookies explicitly with `serverApiFetch()`. Zero tokens in `localStorage` or `sessionStorage`.
- **Rendering discipline ([ADR-0009](../docs/adr/0009-rendering-strategy-matrix.md)):**
  - `ISR` routes (`/`, `/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`) must use cookie-free `publicIsrFetch()` and never call `cookies()`.
  - `SSR` & `SSR+Client` routes use `export const dynamic = 'force-dynamic'` and `serverApiFetch()`.
  - Client interactivity (`"use client"`) lives in leaf islands inside `src/features/<domain>/`.
- **Locked shared files:** Feature branches must not modify `next.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `DESIGN.md`, `src/components/ui/*`, `src/components/kibo/*`, `src/components/shared/*`, or `src/lib/*` outside a dedicated Gate PR.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Cloud Deployment (Vercel)

Deploy `frontend/` as a Vercel project with Root Directory `frontend` and configure:
- `BACKEND_INTERNAL_URL`: deployed Render backend URL (e.g. `https://travel-platform-api.onrender.com`)
- `NEXT_PUBLIC_APP_URL`: deployed Vercel URL
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`: Stripe test-mode publishable key (`pk_test_...`)
