---
name: project-frontend-contracts
description: Enforces Next.js App Router rendering strategies, cookie auth proxy rules, OpenAPI typing, design craft, animations, accessibility, and cloud-deployment standards for the Milestone 2 frontend of the Travel Planning & Booking Platform.
---

# Project Frontend Contracts (Next.js App Router + TypeScript)

## 1. Authorities
1. `docs/requirements/Project Description Markdown/Project_Description.md` (§7.2, §7.3, §9, §10, §11, §13.2) & `docs/requirements/Requirements.xlsx`.
2. `docs/api/openapi.json` & `docs/api-conventions.md` (backend contract — never alter backend contracts casually for UI convenience).
3. `docs/PLAN_M2.md`, `docs/frontend/routes.csv`, and `docs/plan-m2/P1..P8.md` (once created at Gate A).

## 2. Locked Frontend Stack
- **Framework:** Next.js 16 App Router (`cookies()`, `headers()`, `params`, `searchParams` are `async` and must be awaited), React 19, TypeScript (`strict: true`).
- **Styling & Components:** Tailwind CSS v4 + Obsidian Atlas cookie-backed dark theme (`meridian-theme` cookie, zero `localStorage`) + `shadcn/ui` (Radix UI base) + cherry-picked Kibo UI widgets (`dropzone`, `rating`, `tags`, `combobox`, `calendar`, `choicebox`, `status`, `image-zoom`, `table`) + `@phosphor-icons/react` (`/dist/ssr` in Server Components; `lucide-react` is uninstalled) + `motion` (`m` under root `<LazyMotion>`) + `@number-flow/react` + `sonner` (one root `<Toaster />` mounted via `MotionProvider` in `layout.tsx`).
- **API & Typing:** `openapi-typescript` + `openapi-fetch` generated from `docs/api/openapi.json`.
- **State & Forms:** `nuqs` for URL search/filter/pagination state (both SSR and Client), `react-hook-form` + `zod` + `@hookform/resolvers` for forms, `@tanstack/react-query` strictly for live client-interactive surfaces (notifications bell, itinerary editor, likes/comments, moderator grids), `@tanstack/react-table` for admin/moderator tables.
- **Domain Widgets:** `@stripe/stripe-js` + `@stripe/react-stripe-js` (`PaymentElement`), `@dnd-kit/core` + `@dnd-kit/sortable` (`ITN-08` day reorder with accessible buttons), `recharts` (`BON-01` analytics), Playwright (`@playwright/test`) + `@axe-core/playwright` + Vitest.

## 3. Mandatory Next.js Rendering Matrix (§9)
Evaluators explicitly grade mixing rendering strategies and justifying each choice—never slap `"use client"` on whole pages:
- **ISR / Static Rendering (+ SEO `generateMetadata`):**
  - Published Blog Post (`/blog/[id]`)
  - Public Author Page (`/authors/[id]`)
  - Public Itinerary Detail (`/itineraries/public/[id]`)
- **Dynamic SSR (`cache: 'no-store'`):**
  - Blog Listing & Search (`/blog`, `/tags/[tag]`)
  - Public Itinerary Search (`/itineraries/explore`)
  - Private Itinerary Detail (`/itineraries/[id]`)
  - User Booking Pages (`/bookings`, `/bookings/flights/[id]`, `/bookings/hotels/[id]`)
  - Flight & Hotel Search + Details (`/flights`, `/flights/[id]`, `/hotels`, `/hotels/[id]`)
  - Admin & Moderator Dashboards (`/admin/**`, `/moderator/**`)
- **Dynamic SSR + Client Islands:**
  - Blog Editor & Drafts (`/blog/new`, `/blog/mine`, `/blog/[id]/edit`)
  - Itinerary Editor (`/itineraries/[id]/edit`)
- **Client Components (Interactive Islands Only):**
  - Likes, Comments, Reports, Forms, Stripe Checkout, Notification Bell, Drag-and-Drop Reorder, Seat Selector.

## 4. Cookie Auth, SSR Forwarding & Same-Origin Proxy (`ACC-10`, `ACC-19`)
- Configure Next.js `rewrites()` to proxy `/api/:path*` and `/uploads/:path*` to `BACKEND_INTERNAL_URL` (locally `http://localhost:3000`; in cloud deployment the backend origin). Browser requests hit same-origin `/api/...` so `httpOnly`, `SameSite=Lax`, `Secure` cookies work identically in localhost and Vercel + cloud backend.
- Server Components and Route Handlers must use the shared `serverApiFetch()` helper forwarding the `Cookie` header from `await cookies()`—Next.js Server Components do **not** forward browser cookies automatically.
- **Zero tokens in JS storage (`ACC-19`):** Never store tokens or credentials in `localStorage` or `sessionStorage`. Read session state from `GET /api/auth/me` (handling `mustChangePassword` lock by forcing redirect to `/change-password`).
- **`ACC-10` Return-to-Action Flow:** On `401 AUTH_REQUIRED` or guest attempt on restricted actions (book, review, post, comment, like, report, itinerary clone), redirect to `/login?next=<encoded-path-with-query>` and return cleanly to that exact route + `nuqs` state after login.

## 5. UI Craft, Anti-Slop & Requirement Rules (`GEN-02..06`, `GEN-14..17`)
- **No AI Slop:** Never produce generic purple/indigo SaaS templates, empty placeholder cards, or mocked API responses. Follow the visual identity locked in `DESIGN.md` via `/impeccable init` and verify token compliance (`token-mapping`) and layout/CLS (`fix-layout-shift`, `break-ui`, `ui-review`) at `390px`, `768px`, and `1280px`.
- **Purposeful Motion:** Use Emil Kowalski animation/choreography skills tastefully for meaningful feedback (tab transitions, sheet/drawer motion, staggered itinerary/search reveals, press feedback) while respecting `prefers-reduced-motion`, staying off layout-thrashing properties, and preserving zero CLS (`fix-layout-shift`).
- **Plain-Text Blog Body:** Use a structured multiline textarea with live character count—never store HTML/Markdown tags if raw tags would break the backend's `$substrCP` plain-text excerpt on feed cards.
- **Money & Timezones:** Always use the shared `formatMoney(minor, currency)` helper (`JPY` = 0 decimals, `PAY-04`) and display airport times in their returned IANA `timeZone` (`GEN-06`) alongside local labels—never show raw UTC timestamps without timezone context.
- **Forms & Feedback:** Validate client-side with Zod before requests (`GEN-02`), map backend `VALIDATION_FAILED` `details: [{ field, issue }]` straight onto fields, require confirmation dialogs before all delete/cancel actions (`GEN-03`), and ship purposeful empty (`GEN-04`), loading, and recovery error states (`GEN-16`) on every page.
- **Shared Ownership Boundaries:** Never edit `src/app/layout.tsx`, `src/components/ui/*`, `src/lib/*`, or `globals.css` inside feature-lane PRs without a small dedicated Gate-level PR reviewed by Sayed.

## 6. Cloud Deployment Bonus (§7.3)
- If applying for the cloud deployment bonus, evaluation uses **only** the deployed URLs.
- Verify on production URLs: SSR cookie forwarding over HTTPS, image uploads (`/uploads/...` or cloud media URLs), Stripe `PaymentElement` + webhook booking confirmation, e-ticket/itinerary PDF & passenger CSV downloads, FX conversion, and email/in-app notifications.

## 7. Git & PR Verification
- Branch off `develop` (`feature/M2-<ID>-<slug>`), Conventional Commits, append `AI_PROMPTS.txt` without secrets, use `.github/PULL_REQUEST_TEMPLATE.md`, and verify `npm run typecheck`, `npm run lint`, and `npm run build` before PR.
