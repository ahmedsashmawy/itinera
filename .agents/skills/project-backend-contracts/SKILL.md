---
name: project-backend-contracts
description: Enforces NestJS backend routes, schemas, DTOs, transactions, Stripe payments, Swagger docs, testing, and cloud-deployment contracts for the Travel Planning & Booking Platform. Use when writing, auditing, fixing, or extending any backend code or bonus features in Milestone 1 or Milestone 2.
---

# Project Backend Contracts (NestJS + MongoDB Atlas)

## 1. Authorities (In Order)
1. `docs/requirements/Requirements.xlsx` — authoritative for all 104 mandatory + 11 bonus requirements (§14).
2. `docs/requirements/Project Description Markdown/Project_Description.md` — functional brief, rendering matrix, workflow, cloud deployment rules.
3. `docs/api/endpoints.csv` — endpoint contract table (method, path, requirements, owner, class).
4. `docs/api-conventions.md` & `docs/PLAN.md` §7 — shared wire contracts (where they differ, `PLAN.md` §7 wins).
5. `GLOSSARY.md` & `docs/adr/0001..0007` — canonical domain vocabulary and architectural decisions.

## 2. Non-Negotiable Invariants
- **Money & Currencies (`PAY-04`, `PAY-01`, `ADR-0004`):** Integer minor units only (`*Minor`). Use the shared per-currency exponent table (`JPY` has `0` decimals, never hardcode `×100`). Bookings stay in the single `PLATFORM_CURRENCY`; `payments` and `refunds` also store `currency`. Client sends IDs/quantities only—server computes totals from stored snapshots.
- **Dates & Timezones (`GEN-06`):** Store all instants in UTC (`*Utc` / ISO-8601 `Z`). Interpret flight search dates in the departure airport's IANA `timeZone` from `airports`, and hotel stay dates (`checkIn`/`checkOut`, `[from, to)`) in the hotel's derived `timeZone`. Use `TimezoneService`; never duplicate timezone math.
- **Lists & Pagination (`GEN-05`):** `?page=N` returns `{ data, meta: { page, limit: 10, total, totalPages } }` via `Pagination` (`pageQuery`). Fixed limit 10 everywhere, including reference lists. Empty results return `data: []` with `200`, never `404`.
- **Errors (`ErrorFilter`):** Use `AppError` with canonical codes (`AUTH_REQUIRED`, `INVALID_CREDENTIALS`, `ACCOUNT_SUSPENDED`, `ACCOUNT_LOCKED`, `EMAIL_NOT_VERIFIED`, `REVIEW_NOT_ELIGIBLE`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_FAILED`, `DUPLICATE`, `ACCOUNT_HAS_ACTIVE_BOOKINGS`, `INVALID_CURRENCY`, `INSUFFICIENT_SEATS`, `CAPACITY_BELOW_BOOKED`, `FLIGHT_NOT_BOOKABLE`, `FLIGHT_DEPARTING`, `NO_HOLD`, `HOLD_EXPIRED`, `ROOM_UNAVAILABLE`, `PROVIDER_DEACTIVATED`, `POLICY_NOT_ACCEPTED`, `VERSION_CONFLICT`, `UPLOAD_REJECTED`).
- **DTOs & Pipes:** Global validation rejects unknown body fields (`forbidNonWhitelisted: true`) and ignores unknown query fields (`whitelist: true`).
- **Transactions & Inventory (`ADR-0001`):**
  - Run every inventory mutation (`hold`, `confirm`, `expire`, `cancel`, `changeCapacity`, `change-flight`) through `TransactionRunner.run(fn(session))` with `session` passed as a **required** argument to repositories.
  - `room_nights` must **never** carry a MongoDB TTL index—the expiry sweep deletes expired `held` rows inside the transition transaction.
  - Failed Stripe payments leave holds alive so users can retry until expiry; only expiry releases inventory and cancels the `PaymentIntent`.
- **Auth & Sessions (`ADR-0005`, `ADR-0006`):** Two `httpOnly` cookies (`access` 15m at `Path=/` for Next.js SSR + `/api`, `refresh` 7d at `Path=/api/auth`), `SameSite=Lax`, `Secure` in production. Never emit tokens in JSON bodies or `Authorization` headers. Unauthenticated requests return `401 AUTH_REQUIRED` with `details` carrying the requested path (`ACC-10`).
- **Stripe Webhook (`PAY-01`):** `POST /api/payments/webhook` must remain outside the session guard, authenticate strictly via Stripe signature over `rawBody`, and record `webhook_events` inside the conditional transition transaction.
- **Route Registration Order:** Always register literal routes before `:id` routes (`/flights/search` before `/flights/:id`, `/hotels/search` before `/hotels/:id`, `/posts/mine` before `/posts/:id`, `/itineraries/public/search` & `/itineraries/public/:id` before `/itineraries/:id`, `/days/reorder` before `/days/:dayId`).

## 3. Swagger & OpenAPI Sync
- Every route must carry a TitleCase `@ApiTags(...)` matching `app.setup.ts`, requirement IDs in `@ApiOperation({ summary })`, and response `@ApiOkResponse` / error decorators with examples.
- After adding or modifying any route or DTO, regenerate `docs/api/openapi.json` and check `backend/test/e2e/swagger*.e2e-spec.ts` (some specs assert exact route counts under specific prefixes—update `docs/api/endpoints.csv` and specs cleanly when justified under §14).

## 4. Cloud Deployment Readiness (§7.3)
Remember: when applying for the cloud deployment bonus, evaluation runs **exclusively** on the deployed URLs.
- Configure Express `trust proxy` (`app.set('trust proxy', 1)`) behind cloud reverse proxies so `req.ip` and HTTPS headers work reliably.
- Expose a public `/api/health` endpoint for cloud platform health checks (checking process + MongoDB readiness).
- Run `ENABLE_SCHEDULER=true` on a single always-on backend instance (avoid multi-replica double runs; rely on `JobLeaseService`).
- Use persistent/cloud-safe media storage (`GEN-08`) rather than ephemeral container filesystem paths that wipe on restart/redeploy.
- Register the live production Stripe webhook URL and `STRIPE_WEBHOOK_SECRET` in the deployed backend environment.

## 5. Git & Verification Workflow
- Branch off latest `develop` (`feature/<REQ-ID>-<slug>` or `fix/<REQ-ID>-<slug>`). Never commit directly to `main` or `develop`.
- Use Conventional Commits with the requirement ID in subject or body.
- Never commit `.env` or secrets. Append concise developer-scoped entries to `AI_PROMPTS.txt`.
- Before opening a PR: run `npm run lint`, `npm run build`, `npm test`, `npm run e2e:vertical`, and `npm run test:e2e` inside `backend/`.
