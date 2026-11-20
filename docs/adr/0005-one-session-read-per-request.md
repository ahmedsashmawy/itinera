# ADR-0005: One session read per request, throttled activity write

- **Status:** Accepted
- **Date:** 17/11/2026
- **Owners:** P1 (auth), P2 (admin suspension)
- **Requirements:** ACC-06, ACC-19

## Context

Sessions must be revocable: logout revokes the refresh token, an admin suspension kills the session mid-flight, and 30 minutes without an authenticated request expires it (ACC-06). Every authenticated request therefore has to know the current state of the session, not just whether a token was signed correctly.

Writing `lastActivityAt` on every request turns a read-heavy API into a write-heavy one: eight developers, e2e runs and a demo all hit the same M0 cluster.

## Decision

- The access token carries the session id (`sid`).
- The guard performs one indexed read of the session by `sid` per request, rejects a revoked or idle session, and attaches the user.
- `lastActivityAt` is written at most once per 60 seconds per session: the guard compares it with the current time and only then issues the update.
- `sessions.expiresAt` carries a TTL index; `revokedAt` is set by logout and by suspension (`updateMany` over the user's sessions), so the access token dies with the session.

## Consequences

- One extra indexed read per request; no Redis, no second store.
- Idle expiry is accurate to within a minute, which is why the 60-second throttle is safe against a 30-minute window.
- Suspension is immediate for every session of that user; logout is immediate for that session.
- Tests must not assume `lastActivityAt` moves on every call.

## Alternatives rejected

- **Stateless JWT.** Cannot revoke a suspended user's session; ACC-06 and ACC-16 make that mandatory.
- **Redis session store.** Faster reads, but a new service to deploy, secure and seed; Atlas already answers an indexed read.
- **Write `lastActivityAt` on every request.** Multiplies writes for no product benefit.
- **Sliding expiry only on refresh.** A suspended user keeps working for up to 15 minutes.

## References

- `docs/PLAN.md` sections 6 (sessions, ACC-16), 8.6 (session guard)
- `docs/api-conventions.md` section 7 (auth)
