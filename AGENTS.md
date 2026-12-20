# Travel Planning & Booking Platform (SWP) — Agent Guide

Shared instructions for both **Antigravity** and **OpenChamber**.

## Stack & runtime
- **Node:** 26 LTS (`.nvmrc`, `engines.node = 26.x`).
- **Backend (`backend/`):** NestJS 11 + Mongoose/MongoDB Atlas + Stripe test mode + Swagger/OpenAPI (`http://localhost:3000`).
- **Frontend (`frontend/`):** Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS v4 + `shadcn/ui` + Kibo UI + `openapi-fetch` (`http://localhost:3001`).

## Source of truth
- Requirements: `docs/requirements/Requirements.xlsx` (authoritative) and `docs/requirements/Project Description Markdown/Project_Description.md`.
- Backend contract: `docs/PLAN.md`, `docs/api/openapi.json`, `docs/api/endpoints.csv`, `docs/api-conventions.md`.
- Frontend contract & tokens: `docs/PLAN_M2.md`, `frontend/DESIGN.md`, `docs/frontend/routes.csv`, `docs/frontend-conventions.md`.
- ADRs & glossary: `docs/adr/README.md`, `GLOSSARY.md`.
- Prompt log rules: `.agents/skills/ai-prompts-log/SKILL.md` (`AI_PROMPTS.txt`).

## Verification commands
- **Backend (`backend/`):**
  - `npm run build`
  - `npm run lint` / `npm run lint:oxlint`
  - `npm test` (unit, `test/jest-unit.json`)
  - `npm run test:e2e` (`--runInBand`, `test/jest-e2e.json`)
  - `npm run e2e:vertical` (`test/jest-vertical.json`)
  - `npm run export:openapi` (regenerate `docs/api/openapi.json` after API changes)
- **Frontend (`frontend/`):**
  - `npm run typecheck` (`next typegen && tsc --noEmit`)
  - `npm run lint` / `npm run lint:oxlint` / `npm run lint:design`
  - `npm run build`
  - `npm test` (Vitest) / `npm run test:e2e` (Playwright)
  - `npm run gen:api` (regenerate `src/lib/api/schema.d.ts` after `export:openapi`)

## Guardrails
- Never read or commit `backend/.env` or `frontend/.env*`; use `.env.example` for schema reference.
- After any backend DTO/controller contract change, run `npm run export:openapi` in `backend/` and `npm run gen:api` in `frontend/`.
- Do not modify `travel-booking-platform-submission.zip` unless explicitly requested.
