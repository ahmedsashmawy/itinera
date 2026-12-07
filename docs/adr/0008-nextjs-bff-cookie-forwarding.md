# ADR-0008: Next.js Same-Origin Rewrites & Cookie Forwarding

- **Status:** Accepted
- **Date:** 07/12/2026
- **Owners:** P1 (Sayed — scaffold & auth), P7 (Abd El Hady — payment checkout flows)
- **Requirements:** ACC-04, ACC-06, ACC-10, ACC-19

## Context

`docs/adr/0006-two-httponly-cookies.md` stores authentication exclusively in two `httpOnly` `SameSite=Lax` cookies (`access` 15m with `Path=/`, `refresh` 7d with `Path=/api/auth`), and §8.1 explicitly forbids `localStorage`/`sessionStorage` token storage. In Milestone 2 + §7.3 Cloud Deployment Bonus, the Next.js App Router frontend runs on a separate port (`:3001` locally) or separate domain (`vercel.app` in production, while the NestJS backend runs on `onrender.com`). Calling a different domain cross-origin in modern browsers blocks or drops `SameSite=Lax` cookies, while Next.js Server Components (`SSR`) do not forward incoming browser cookies to upstream API calls automatically.

## Decision

Configure `frontend/next.config.ts` with Next.js `rewrites()` mapping `/api/:path*` and `/uploads/:path*` to `process.env.BACKEND_INTERNAL_URL` (default `http://localhost:3000`):

- **Browser requests** (`apiClient` / `<img src="/uploads/...">` / file downloads) hit same-origin `/api/*` and `/uploads/*` on the Next.js origin, so `httpOnly` `SameSite=Lax` cookies and session state behave identically on `localhost:3001` and `*.vercel.app` in production.
- **Server Components & Route Handlers** use `serverApiFetch()` (`frontend/src/lib/api/server.ts`), which reads `(await cookies()).toString()` and passes the `cookie` header explicitly to `${BACKEND_INTERNAL_URL}/api/...` with `cache: 'no-store'`.
- **Client refresh & `ACC-10` redirect:** On `401 AUTH_REQUIRED`, clients first attempt a single `POST /api/auth/refresh` before redirecting to `/login?next=<encoded>`.
- **Stripe Webhooks exception:** Stripe delivers signed webhooks directly to the backend public URL (`https://<backend>/api/payments/webhook`), bypassing the Next.js frontend proxy so `rawBody` signature verification stays intact.

## Consequences

- Zero CORS preflight overhead or `SameSite=None` cookie loosening for browser calls; auth works identically in local dev and Vercel + Render production.
- `BACKEND_INTERNAL_URL` stays server-only and never leaks to client bundles.
- Public `ISR` pages (`/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`) **must not** call `serverApiFetch()` or `cookies()`, using plain cookie-free `fetch` with `next: { revalidate }` instead.

## Alternatives rejected

- **Cross-origin browser requests (`NEXT_PUBLIC_API_URL` -> `onrender.com` with `SameSite=None`):** Fails on Safari/ITP third-party cookie restrictions and weakens CSRF posture vs `SameSite=Lax`.
- **Copying JWT into NextAuth or client `sessionStorage`:** Violates ACC-19 ("tokens must not be stored in browser-accessible storage") and creates dual session-revocation state against MongoDB `sessions`.

## References

- `docs/adr/0006-two-httponly-cookies.md`
- `docs/PLAN_M2.md` §6, `docs/frontend-conventions.md` §1–2
- `docs/requirements/Project Description Markdown/Project_Description.md` §7.3, §8.1
