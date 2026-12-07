# ADR-0006: Two httpOnly cookies per ACC-19

- **Status:** Accepted
- **Date:** 17/11/2026
- **Owners:** P1 (auth and release), P8 (CORS for the M2 client)
- **Requirements:** ACC-04, ACC-06, ACC-19

## Context

ACC-19 requires authentication to use httpOnly cookies, so a token must never be readable from JavaScript. A single cookie is simple but forces one lifetime for both the fast, frequently sent credential and the long-lived one. Logout must clear the credential and revoke it server-side (ACC-06). The M2 frontend will call the API cross-origin from its own dev server, with credentials.

## Decision

Two cookies, both `httpOnly`, `Secure` in production and `SameSite=Lax`:

- an access cookie, 15 minutes, `Path=/`, carrying the session id (`sid`) so Next.js SSR forwards it alongside browser `/api/*` requests;
- a refresh cookie, 7 days, `Path=/api/auth`, carrying an opaque refresh token whose hash is stored on the session.

`POST /api/auth/refresh` checks idle time, rotates the refresh `jti` and issues a new access cookie. Logout clears both cookies and sets `revokedAt` on the session. Errors use the standard JSON envelope; auth is never conveyed in a header or a query string.

## Consequences

- No token is reachable from JavaScript; XSS cannot exfiltrate it by reading storage.
- CORS must allow credentials with an explicit `CORS_ORIGIN`; a wildcard origin is incompatible and is treated as a bug.
- `SameSite=Lax` blocks cross-site form posts; state-changing endpoints are JSON, which a simple cross-site form cannot send.
- A stolen refresh cookie is bounded by rotation and by the 30-minute idle rule.
- Swagger needs the cookie auth scheme, not a bearer field.

## Alternatives rejected

- **localStorage.** Directly contradicts ACC-19's httpOnly requirement.
- **One cookie for both lifetimes.** Either the access credential lives too long or the user is logged out every 15 minutes.
- **`Authorization: Bearer`.** Also contradicts ACC-19 and loses the browser's automatic cookie handling.
- **`SameSite=None`.** Needed only for a third-party embedding the product does not have; it enlarges the CSRF surface.

## References

- `docs/PLAN.md` sections 6 (sessions), 7 (auth matrix, CORS), 8.6
- `docs/api-conventions.md` section 7 (auth)
