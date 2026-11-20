# Backend

NestJS 11 + Mongoose 8. Every rule comes from `docs/PLAN.md` sections 6-8,
`docs/api-conventions.md` and `docs/design/`; this file only says where things
live so no lane re-invents them.

## Run

```bash
cp ../.env.example .env      # then fill MONGODB_URI, JWT secrets, SEED_ADMIN_*
npm install
npm run seed                 # reference collections + admin, idempotent
npm run seed -- --reset-admin # also update existing admin password from .env
npm run start:dev            # http://localhost:3000/api, Swagger at /api/docs
```

`npm run seed` is idempotent: it upserts by the CSV key and leaves an existing
admin untouched unless `--reset-admin` is passed. Each lane adds its demo rows
to `src/seed/seed.service.ts` using the same rule.

## What P1 put in place

| Area | Where |
|---|---|
| Config, setup and env validation | `src/config/env.ts`, `src/app.setup.ts`, `src/database/mongoose.config.ts` |
| Error envelope and codes | `src/common/errors/`, `src/common/filters/error.filter.ts` |
| Validation policy (body rejects unknown fields, query ignores them) | `src/common/validation/` |
| Pagination (`pageQuery`, `buildPage`, `paginate`, `{ data, meta }`, page size 10) | `src/common/pagination/pagination.ts` |
| Timezone (`toUtcRange`, `format`, `dateInZone`) | `src/common/timezone/timezone.service.ts` |
| TransactionRunner (the only place a session opens) | `src/common/transactions/transaction-runner.service.ts` |
| Job lease (PLAN.md 8.7) | `src/common/leases/job-lease.service.ts` |
| NotificationWriter (six types, fixed payload keys, optional session) | `src/modules/notifications/` |
| AuditWriter (six actions, flat metadata, optional session) | `src/modules/audit/` |
| Booking lifecycle enum (GEN-11) | `src/common/enums/booking-status.ts` |
| Auth, sessions, two cookies, guard, admin reset | `src/modules/auth/`, `src/modules/users/` |
| Reference collections, currency math (`toMinor`, `fromMinor`, `format`, `convertMinorUnits`) | `src/modules/reference/` |
| FX cache and daily lease (P8 consumes it) | `src/modules/fx/` |
| Schemas for the P1 collections | `src/database/schemas/` |
| Seed | `src/seed/` |

`CommonModule` is global: inject `TransactionRunner`, `TimezoneService`,
`JobLeaseService` or `SessionTokensService` without importing anything.
`NotificationsModule` and `AuditModule` export their writers; import those two
modules where you need them.

## Rules a new module must follow

- No controller builds an error body: throw `AppError(code, message, details)`
  (or any typed failure with a canonical `code` and a `details` array); `ErrorFilter`
  selects the HTTP status and builds the envelope.
- Lists go through `paginate` (or `pageQuery` + `buildPage` for aggregations) and
  return `{ data, meta }`; page size is 10.
- Request bodies reject unknown fields; query DTOs ignore them.
- A route is protected unless marked `@Public()`. Roles use `@Roles('admin')`.
- Inventory writes run inside `TransactionRunner.run(session => ...)` and pass
  the session to every adapter as a required argument.
- Mutating a booking status uses `BOOKING_TRANSITIONS`, never a hand-written
  pair of strings.
- Money amounts are integer minor units using `CurrencyService` / `currency.math.ts`;
  never multiply or divide by a literal `100`.
- Swagger: one tag per module and the requirement ID in every summary.

## Tests

```bash
npm run build       # nest build
npm run lint        # ESLint across src and test
npm test            # unit tests (no database)
npm run test:e2e    # auth, users, reference, primitives and Swagger audit over HTTP
npm run e2e:vertical
```

The HTTP suites boot the real app via `configureApp` and use an in-memory
single-node replica set by default, so `withTransaction` works and the shared
Atlas database is never a test target. Set `E2E_MONGODB_URI` to use a disposable
cluster instead; the harness refuses any database whose name does not end in `_e2e`
and clears collections with `deleteMany` so `readWrite` permissions suffice.

## Not in this lane

ACC-02 and ACC-07 (verification and reset links) are bonus work behind the
mandatory cut-off; `email_verifications` and `password_reset_tokens` schemas are
already present for them. The mail transport is P2's; `NotificationWriter`
queues rows with `emailStatus: pending` and P2's retry job drains them.
