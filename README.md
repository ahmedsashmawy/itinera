# Travel Planning & Booking Platform — Backend

Milestone 1 of Software Project I (Winter 2026): a NestJS + MongoDB backend for flight and hotel search, transactional holds and bookings, Stripe test-mode payments, itinerary planning, budgets and a travel blog. The frontend is Milestone 2.

| Field | Value |
|---|---|
| Team | 8 members, Sayed (P5) leads |
| M1 — backend | Friday 20/11/2026 |
| M2 — frontend | Friday 11/12/2026 |
| Scope | 104 mandatory requirements (169 points), 11 bonus (21 points), 141 routes |

## Current state

As of 17/11/2026 this repository holds the contracts, the plan, seven architecture decision records and the seed data. The NestJS application is scheduled to land at Gate A (17/11 22:00): `backend/` currently contains `seed/` only and there is no `package.json` yet.

The steps below are the target setup. If `backend/package.json` exists, the application has landed and the first paragraph of this section is stale — everything after it is meant to work. If it does not exist, `npm install` has nothing to install yet; the variable names, the seed data and the test command are already fixed in `docs/PLAN.md` and `.env.example`, and this file documents them.

## Where the truth lives

| Question | File |
|---|---|
| What must be built | `docs/requirements/Requirements.xlsx` — authoritative under section 14 of the brief |
| Which endpoint exists and who owns it | `docs/api/endpoints.csv` — 141 rows, one owner each |
| Request and response shapes, errors, auth | `docs/api-conventions.md` |
| Plan, schedule, gates, cut order | `docs/PLAN.md` |
| Who builds what | `docs/plan/README.md` and one file per member; a derived split of the row above, not a second source |
| Module interfaces and failure ownership | `docs/design/modules.md` |
| Vocabulary | `GLOSSARY.md` |
| Decisions and why | `docs/adr/` |

`docs/requirements/Project Description.md` is a text conversion of the PDF. It is not authoritative: where it is thinner than the workbook, the workbook wins. The workbook is also where the five details the conversion drops are restored (the e-ticket PDF, the stored payment currency, the admin-set temporary password, seats remaining per cabin, and the role returned at login).

## Prerequisites

| Dependency | Why it is required |
|---|---|
| Node.js 20 LTS or newer | the runtime; check with `node -v` and `npm -v` |
| MongoDB Atlas M0 cluster | a three-node replica set, because every inventory write runs in a multi-document transaction |
| Stripe account in **test mode** + the Stripe CLI | payments, and the webhook that confirms a booking |
| Git + access to this repository | branch-per-requirement workflow, protected `main` and `develop` |
| SMTP account | optional — without it, mail lands in a file outbox |
| FXRatesAPI | no key required as of the last check; verify once before relying on it |

### 1. MongoDB Atlas

1. Create a **free M0** cluster in the region closest to the team (eu-west or me-south).
2. **Database Access** → add one user with read/write on the application database. Not an Atlas admin account; the application never needs one.
3. **Network Access** → add `0.0.0.0/0` for the build week, or the team's public IPs. This is a shared development cluster holding test data only; narrow the range when the build ends.
4. **Connect → Drivers** → copy the `mongodb+srv://...` string. Put the database name in the path (`/travel`) or set `MONGODB_DB=travel`.
5. Verify: `npm run seed` finishes, then Browse Collections shows the reference collections.

An M0 cluster is a three-node replica set, which is what makes `withTransaction` available. A standalone MongoDB — a local `mongod` with no replica set — refuses it with `Transaction numbers are only allowed on a replica set member or mongos`. That error means the URI, not the code.

### 2. Stripe (test mode)

1. Dashboard in **test mode**; copy `sk_test_...` and `pk_test_...` into `backend/.env`. Never into the repository.
2. Install the CLI and log in:

   ```bash
   winget install Stripe.StripeCLI
   stripe login
   ```

3. Forward events to the local API:

   ```bash
   stripe listen --forward-to localhost:3000/api/payments/webhook
   ```

   The CLI prints `whsec_...` at startup; put it in `STRIPE_WEBHOOK_SECRET`, or read it again with `stripe listen --print-secret` if signature checks start failing.

   That secret is per device and per account. It is **not** the dashboard's endpoint secret, and it changes if a real endpoint is ever registered.

4. **Only one member runs `stripe listen` at a time.** Two forwarders mean every event is processed twice on two machines.

5. Test card `4242 4242 4242 4242`, any future expiry and any CVC. Server-side confirmation uses `pm_card_visa`.

### 3. Mail (optional)

Set `MAIL_HOST` to use SMTP. With it blank, mail is written to `backend/tmp/outbox/` and the request still succeeds — sending never fails a request. Delivery status lives on the notification row and is retried every five minutes. Links use `APP_BASE_URL`.

### 4. Exchange rates

```bash
curl "https://api.fxratesapi.com/latest?base=USD"    # PowerShell: Invoke-RestMethod "https://api.fxratesapi.com/latest?base=USD"
```

The response shape is `{success, date, base, rates}`. The backend requests only the currency codes listed in `Countries.csv`, caches one fetch per day in MongoDB and refreshes on demand under a lease once the cache is older than 24 hours; when the API is unavailable it falls back to the last cached rate, and a code with no cached rate is reported as unavailable rather than converted at an invented one. The plan records that this endpoint needed no key when last checked (11/11/2026, not re-checked since); call it once before the build depends on it.

## Setup

```bash
git clone <repository-url>
cd Project

cp .env.example backend/.env        # PowerShell: Copy-Item .env.example backend/.env
cd backend
npm install
npm run seed
npm run start:dev
```

`backend/.env` is gitignored (`.env` and `.env.*`, with `.env.example` kept). Run every command from `backend/`: the env file and the relative `UPLOAD_DIR` and outbox paths are resolved from the working directory.

The Atlas connection string comes from P5 through a private channel — it is not in the repository, and `MONGODB_URI` in your copy is the only thing you need from someone else. Everything a single member needs is generated locally: the JWT secrets, the seed admin credentials, the Stripe test keys (from the account owner) and the webhook secret (from your own `stripe listen`).

`npm run seed` and `npm run e2e:vertical` are the two script names `PLAN.md` fixes. `start:dev` is the Nest CLI default. If `backend/package.json` names them differently, use what it declares — do not add a wrapper script that hides it.

### Environment variables

Every variable below exists in `.env.example`. Fill the blank ones before the first run.

| Variable | Required | Meaning |
|---|---|---|
| `NODE_ENV` | yes | `development` locally |
| `PORT` | yes | API port, default `3000` |
| `APP_BASE_URL` | yes | Public base for links in emails, e.g. `http://localhost:3000` |
| `CORS_ORIGIN` | yes | The one origin allowed to send cookies. Set to the Next.js origin in M2 |
| `MONGODB_URI` | yes | Atlas SRV string, password included. Never committed |
| `MONGODB_DB` | yes | `travel`; the test runner creates and seeds `travel_e2e` separately |
| `JWT_ACCESS_SECRET` | yes | Random, at least 32 bytes. `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `JWT_REFRESH_SECRET` | yes | Random and different from the access secret |
| `STRIPE_SECRET_KEY` | yes | `sk_test_...` |
| `STRIPE_PUBLISHABLE_KEY` | yes | `pk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | yes | `whsec_...` printed by `stripe listen`, not the dashboard value |
| `PLATFORM_CURRENCY` | yes | One currency for every price, payment and refund (PAY-04). Must be a code from `Countries.csv` |
| `FX_API_KEY` | no | Blank; the current provider does not need one |
| `FX_API_BASE` | yes | `https://api.fxratesapi.com` |
| `MAIL_HOST` | no | Blank falls back to the file outbox |
| `MAIL_PORT` | no | Usually `587` |
| `MAIL_USER` | no | SMTP user |
| `MAIL_PASS` | no | SMTP password or app password |
| `MAIL_FROM` | no | Sender address, e.g. `Travel Platform <no-reply@example.com>` |
| `EMAIL_VERIFICATION_REQUIRED` | yes | `false` for the demo. `true` blocks booking until a link is opened (ACC-02, bonus) |
| `ENABLE_SCHEDULER` | yes | `true` on exactly one machine. Two machines double every background job |
| `ENABLE_PAYMENT_RECONCILE` | yes | `false`. Enables the dev-only reconcile route, which is also owner- or admin-gated |
| `UPLOAD_DIR` | yes | `./uploads`, relative to `backend/` |
| `MAX_UPLOAD_MB` | yes | `5`; the media rule also caps images per owner (5 per post, activity or hotel; 1 logo per airline) |
| `SEED_ADMIN_EMAIL` | yes | The seeded admin. There is no admin self-registration (ACC-18) |
| `SEED_ADMIN_PASSWORD` | yes | The password the seeded admin gets. Registration rules apply (`PLAN.md` §6): 8+ characters, at least one letter and one digit |

### Seed data

`npm run seed` is idempotent — running it twice does not duplicate anything — and it builds:

- The four reference collections from `backend/seed/data/`: `Countries.csv`, `Cities.csv`, `Airports.csv`, `Attractions.csv`. Each file holds 8 data rows plus a header, the CSV key is kept as a string `_id`, and the airport `time_zone` column is the only source of IANA zones.
- The admin from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.
- The seeded hotel and its moderator.
- A registered user with a past **Completed** stay, so the review demo has an eligible booking.
- The demo inventory from `docs/PLAN.md` §13: two flights on the same route and cabin (for the change-flight demo), one full cabin (for the negative test), and seeded payments for the analytics view.

`npm run seed` prints every credential it creates. They are never committed.

The committed CSVs are a sample. Evaluation runs the full files, so the seed reads UTF-8, strips a BOM and CR, and expects non-ASCII names.

### Run and verify

```bash
npm run start:dev
```

| What | Where |
|---|---|
| API base | `http://localhost:3000/api` |
| Swagger UI | `http://localhost:3000/api/docs` |
| Seed images | `http://localhost:3000/uploads/seed` |
| Stripe webhook | `http://localhost:3000/api/payments/webhook` (public, signature-authenticated) |

Smoke test in Swagger:

1. `POST /api/auth/login` with the seeded admin. The response sets two httpOnly cookies; `GET /api/auth/me` returns the role.
2. `GET /api/airports` returns airports with their IANA zone (GEN-06).
3. `GET /api/reference/currencies` lists the codes from `Countries.csv`.
4. `GET /api/flights/search` with a seeded route and date returns priced cabins.

If step 1 succeeds but step 2 returns 401, the cookie is not being sent — check `CORS_ORIGIN` and that Swagger is opened on the same host you logged in on.

## Demo accounts

The seed creates the admin from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, the seeded hotel's moderator, and a registered user with a past Completed stay for the review demo. `npm run seed` prints the credentials; they are never committed.

The demo script in `docs/PLAN.md` §13 walks the whole system in order, including the negative cases, and is rehearsed on 19/11.

## Tests

```bash
cd backend
npm run e2e:vertical
```

`npm run e2e:vertical` is the Gate B command: nine specs, a fresh `travel_e2e` database, `ENABLE_SCHEDULER=false`, and a webhook payload signed with Stripe's test helper so it never depends on `stripe listen`. The shared database is never a test target. The run summary is pasted into the Gate B issue.

The nine specs, in order:

1. Register, then login sets httpOnly cookies.
2. One-way search returns priced cabins.
3. Hold three seats.
4. 21 parallel holds on five seats yields five, and the counter invariant holds.
5. Complete the booking, then `POST /api/payments` returns a PaymentIntent.
6. The webhook confirms the booking from a payload signed with Stripe's test helper.
7. Confirm leaves `available = capacity - booked - held`.
8. Payment before policy acceptance is refused.
9. Cancel refunds per tier.

The full suite — mandatory, bonus and unit — is listed in `docs/PLAN.md` §9. Unit tests underneath both layers cover tier selection, minor-unit conversion per currency and night expansion.

## Working on it

- Start with your lane file: `docs/plan/P1.md` … `P8.md`, mapped to names in `docs/plan/README.md`. It lists your requirement IDs, your routes, your days and who you are waiting on.
- Branches: `feature/<REQ-ID>-<description>`, `fix/<REQ-ID>-<description>`, `refactor/<description>`, `docs/<description>`, always from the latest `develop`.
- Every PR names its requirement IDs, keeps to its own change, and is reviewed by P5 before merge. Nothing is pushed straight to `develop` or `main`.
- `main` and `develop` are protected. `develop` merges to `main` at release as a merge commit, never a rebase.
- Commits follow Conventional Commits and every member commits on each of the four build days.
- Every AI-assisted change gets an entry in `AI_PROMPTS.txt`, using the template already at the top of that file (brief §11.1: date, student, tool, requirement ID, prompt, how the output was used). Append chronologically; never rewrite earlier entries. `.gitattributes` marks the file `merge=union`, so two people appending at once merge instead of conflicting. Never paste secrets, tokens or credentials into an AI tool.
- Section 7 of `docs/PLAN.md` is the contract: money in integer minor units at the per-currency exponent, UTC instants with zones in responses, one error envelope, page size 10, one auth matrix. It is copied verbatim into agent prompts. A prompt that paraphrases it is a bug.

### Making your first change

```bash
git clone <repository-url>
cd Project
git checkout develop
git pull
git checkout -b feature/FLT-22-hold-seats

# edit, run it, commit
git add -A
git commit -m "feat(flights): hold seats inside one transaction"
git push -u origin feature/FLT-22-hold-seats
```

Open the PR into `develop` with `.github/PULL_REQUEST_TEMPLATE.md`; it asks for the requirement IDs, the commands you ran with their real output, and the `AI_PROMPTS.txt` entry. P5 reviews before merge; delete the branch afterwards.

### Schedule and gates

| When | What |
|---|---|
| 17/11 22:00 | **Gate A** — repo, Atlas, contracts, seed, auth core, primitives, schemas |
| 18/11 18:00 | **Gate B** — `npm run e2e:vertical` exits 0 on `develop` |
| 19/11 12:00 | Mandatory cut-off, then the ladder in `PLAN.md` §4.2 |
| 19/11 18:00 | Bonus cut-off |
| 19/11 22:00 | Release candidate tagged |
| 20/11 | Fixes only, merge to `main`, submit |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Transaction numbers are only allowed on a replica set member or mongos` | the URI points at a standalone server | use the Atlas SRV string; M0 is a replica set |
| `MongooseServerSelectionError` / connection timeout | the IP is not allowlisted | add it under Atlas → Network Access |
| Webhook returns 400, `No signatures found matching the expected signature` | wrong `STRIPE_WEBHOOK_SECRET`, or a JSON parser consumed the raw body | re-read the secret with `stripe listen --print-secret`; the webhook route must keep the raw body |
| Webhook returns 200 but nothing is confirmed | the booking already expired, or the event was replayed | replays are ignored by design; a late payment is refunded, not applied |
| `E11000 duplicate key` while seeding | a non-idempotent write, or a stale row from an older seed | fix the seed; the test runner recreates `travel_e2e`, and no script should ever target `travel` destructively |
| 401 on every route in Swagger | cookies not sent | log in on the same host and port; check `CORS_ORIGIN` |
| Uploaded image 404 | `UPLOAD_DIR` resolved outside `backend/` | run from `backend/`, or use an absolute path |
| Background jobs run twice | `ENABLE_SCHEDULER=true` on two machines | one machine only; the lease keeps them apart but the second copy is wasted work |
| Currency conversion unavailable | the code is not in `Countries.csv`, or no cached rate exists | only listed codes are supported; anything else is `400 INVALID_CURRENCY` |
| Payment can be created without accepting policies | policy acceptance is skipped | `POLICY_NOT_ACCEPTED` is enforced before any PaymentIntent; a 200 here is a bug |

`POST /api/payments/:id/reconcile` exists for the case where the CLI is not running: it fetches the PaymentIntent from Stripe. It is disabled unless `ENABLE_PAYMENT_RECONCILE=true` and the caller owns the booking or is an admin.

## Repository layout

```
backend/              NestJS application (code lands at Gate A)
  seed/data/          Countries.csv, Cities.csv, Airports.csv, Attractions.csv
  seed/images/        committed seed images, served from /uploads/seed
frontend/             Milestone 2 placeholder
docs/
  api/                endpoints.csv; openapi.json is exported here on 19/11
  plan/               one file per member, derived from PLAN.md
  adr/                seven architecture decisions
  design/             module interfaces
  requirements/       workbook, PDF, rendered pages
  PLAN.md             the milestone plan
GLOSSARY.md
AI_PROMPTS.txt
.env.example
```

`docs/requirements/Project Description PNGs/` is gitignored — 12 MB of page renders that only the highlight audit needs. A fresh clone has the PDF and the workbook, not the renders.

## Milestone 2 handoff

The Next.js frontend starts after the M1 submission. It inherits GEN-14 to GEN-17 and the UI halves of ACC-10, GEN-02, GEN-03, GEN-04 and FLT-23. Three backend decisions the frontend depends on: per-currency minor-unit exponents (JPY has none), the completed-booking trigger, and the fact that payments and refunds store their own currency while bookings do not. Cookie auth means `credentials: include` plus a `CORS_ORIGIN` allowlist, so set that variable now rather than at integration time.
