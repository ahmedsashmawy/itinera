# Travel Planning & Booking Platform — Backend

Milestone 1 of Software Project I (Winter 2026): a NestJS + MongoDB backend for flight and hotel search, transactional holds and bookings, Stripe test-mode payments, itinerary planning, budgets and a travel blog. The frontend is Milestone 2.

- **Team:** 8 members, P5 leads.
- **M1 deadline:** Friday 20/11/2026. **M2 deadline:** Friday 11/12/2026.
- **Scope:** 104 mandatory requirements (169 points) and 11 bonus requirements (21 points).

## Where the truth lives

| Question | File |
|---|---|
| What must be built | `docs/requirements/Requirements.xlsx` — authoritative under section 14 of the brief |
| Which endpoint exists and who owns it | `docs/api/endpoints.csv` |
| Request and response shapes, errors, auth | `docs/api-conventions.md` |
| Plan, schedule, gates, cut order | `docs/PLAN.md` |
| Module interfaces and failure ownership | `docs/design/modules.md` |
| Vocabulary | `GLOSSARY.md` |
| Decisions and why | `docs/adr/` |

`docs/requirements/Project Description.md` is a text conversion of the PDF. It is not authoritative: where it is thinner than the workbook, the workbook wins.

## Repository layout

```
backend/              NestJS application
  seed/data/          Countries.csv, Cities.csv, Airports.csv, Attractions.csv
  seed/images/        committed seed images, served from /uploads/seed
frontend/             Milestone 2 placeholder
docs/
  api/                endpoints.csv; openapi.json is exported here on 19/11
  adr/                seven architecture decisions
  design/             module interfaces
  requirements/       workbook, PDF, rendered pages
  PLAN.md             the milestone plan
GLOSSARY.md
AI_PROMPTS.txt
.env.example
```

## Setup

Requires Node.js 20+, a MongoDB Atlas M0 cluster (a three-node replica set, because the inventory design uses multi-document transactions), and the Stripe CLI for local webhook forwarding.

```bash
cp .env.example backend/.env      # fill the blanks; backend/.env is never committed
cd backend
npm install
npm run seed
npm run start:dev
```

- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- Stripe webhook: `stripe listen --forward-to localhost:3000/api/payments/webhook` on one machine only; copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`.

### Demo accounts

The seed creates the admin from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, the seeded hotel's moderator, and a registered user with a past Completed stay for the review demo. `npm run seed` prints the credentials; they are never committed.

## Tests

```bash
cd backend
npm run e2e:vertical
```

`npm run e2e:vertical` is the Gate B command: nine specs, a fresh `travel_e2e` database, `ENABLE_SCHEDULER=false`, and a webhook payload signed with Stripe's test helper so it never depends on `stripe listen`. The shared database is never a test target. The run summary is pasted into the Gate B issue.

## Working agreement

- Branches: `feature/<REQ-ID>-<description>`, `fix/<REQ-ID>-<description>`, `refactor/<description>`, `docs/<description>`, always from the latest `develop`.
- Every PR names its requirement IDs, keeps to its own change, and is reviewed by P5 before merge.
- `main` and `develop` are protected. `develop` merges to `main` at release as a merge commit, never a rebase.
- Commits follow Conventional Commits and every member commits on each of the four build days.
- Every AI-assisted change gets an entry in `AI_PROMPTS.txt`. Never paste secrets, tokens or credentials into an AI tool.
- Schedule: Gate A 17/11 22:00, Gate B 18/11 18:00, mandatory cut-off 19/11 12:00, bonus cut-off 19/11 18:00, release candidate 19/11 22:00, submission 20/11.
