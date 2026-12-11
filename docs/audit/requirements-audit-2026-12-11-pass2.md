# Requirements Audit, second pass — 2026-12-11

**Scope:** whole repository (`develop` @ `5436bab`, after PRs #283 to #288 closed
every gap from the [first pass](requirements-audit-2026-12-11.md)), audited again
against `docs/requirements/Project Description Markdown/Project_Description.md` and
`docs/requirements/Requirements.xlsx` (104 mandatory and 11 bonus requirements).

**Method:** eight independent read-only audits (ACC, FLT, HTL, PAY and lifecycle,
ITN, BLG and moderation, GEN and UX, endpoints/bonus/structure). Each traced every
clause of every requirement from controller to DTO to service to schema to the
Next.js page. Every candidate gap was then re-checked by hand against the cited
code before it was accepted or rejected. Fixes are on branch
`fix/GEN-05-HTL-23-audit-gaps`.

## 1. Result

| Area | Before this pass | After this pass |
|---|---|---|
| Mandatory requirements | 99 Met · 5 Partial | **104 / 104 Met** |
| Bonus requirements | 11 / 11 Met | 11 / 11 Met |
| §8 endpoints | all present | all present, plus `GET /api/posts/:id/comments` (GEN-05) |
| §9 rendering strategy | matches | matches |

## 2. Gaps found and fixed

| # | Req | Gap (clause not met) | Fix |
|---|---|---|---|
| 1 | GEN-05, BLG-05 | "paginate every list longer than 10 rows": a post's comments were loaded and rendered whole (`blog.service.ts` `detailFor`, `post-interactions.tsx`). | New `GET /api/posts/:id/comments?page=` (oldest first, page size 10, same visibility gate as the post detail). The detail inlines page 1 plus `commentsMeta`; the UI pages with `PaginationBar`, and a new comment jumps to the last page. |
| 2 | BLG-06 | "like a post once and remove the like": the detail never told a viewer they already liked the post, so a returning user saw "Like". | The detail returns `likedByViewer`; the cookie-aware client re-read sets the button state (the ISR page is cookie-free). |
| 3 | HTL-23 | "becomes Completed once its check-out **date** has passed": completion fired at the check-out *time* on the check-out date. | `lifecycle.ts` `hasCheckOutPassed` compares the hotel-local calendar date only; unit and E2E tests updated. |
| 4 | GEN-02 | "field-level validation messages on all forms": the admin direct-moderation form validated by toast only, and the public-itinerary search showed one combined message for Min/Max days. | Both now render `FieldError` under the field with `aria-invalid` and `aria-describedby`. |
| 5 | ACC-17 | "filterable by … date range": the filter used `createdAt`, while the list's "dates" column shows travel dates. | `from`/`to` now match a flight's outbound departure and a hotel stay that overlaps the range; labels read "Travel from" / "Travel to". |

## 3. Housekeeping fixed

- `.env.example` documents `SEED_RESET_ADMIN` (read by `backend/src/seed/seed.ts`) and that development SMTP should point at a test inbox (GEN-01-B); README count updated to 27 variables.
- `AI_PROMPTS.txt` template gains the `Tool:` line of the §11.1 recommended format, and this audit is logged.
- `docs/api/openapi.json`, `docs/api/endpoints.csv` and the frontend `schema.d.ts` are regenerated for the new endpoint.

## 4. Reviewed and kept (no requirement failure)

| Item | Reason kept |
|---|---|
| Itinerary days, activities and budget rows are not paged in the editor (GEN-05) | They are the contents of one itinerary capped at 60 days (ITN-05), not a list view; paging would break drag reordering (ITN-08). |
| City-group subtotals stay in their entry currencies (ITN-18) | ITN-09 asks for the subtotal; the converted totals by category, by day and overall carry the rate date. Documented in `docs/design/itineraries.md`. |
| A payment that succeeds after `holdExpiresAt` but before the 30 s sweep confirms if inventory is still free (FLT-22, HTL-18) | Unchanged from the first pass; `Expired → Confirmed` is blocked and late payments are auto-refunded. |
| Frontend labels prices `USD` | USD is the single platform currency (PAY-04). |
| `payment_method_types: ['card']` | PAY-01 asks for card payments in Stripe test mode. |
| ACC-02 off by default (`EMAIL_VERIFICATION_REQUIRED=false`) | Bonus; set it to `true` for the demo of ACC-02. |

## 5. Still open (process, not code)

- **§10.2 / §13.2 `develop → main` release.** `origin/main` is still at the M1 merge (2026-11-20). The final submission branch must receive the M2 release.
- **`AI_PROMPTS.txt` past entries have no `Tool:` line.** Earlier entries are not rewritten (the log's own rule); each member can confirm which tool they used.
- **GEN-14 to GEN-17** are qualitative and were checked statically only (shared components, tokens, `loading.tsx` / `error.tsx`, responsive classes).

## 6. Verification

Run on `fix/GEN-05-HTL-23-audit-gaps`:

| Check | Result |
|---|---|
| Backend lint / build | pass (0 errors) |
| Backend unit | **334 / 334** (38 suites) |
| Backend E2E | **479 / 479** (35 suites) |
| Frontend typecheck / lint | pass (0 errors; the 44 existing warnings are all in `components/icons/*`) |
| Frontend Vitest | **455 / 455** (80 files) |
| Frontend `next build` | pass |
