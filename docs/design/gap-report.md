# Coverage gaps - Milestone 1

This file reports the gap between the 115 requirement IDs and the 141 endpoint rows in `docs/api/endpoints.csv`, one day before Gate A. It answers one question: which requirements have no endpoint, which have an endpoint that another requirement owns, and which endpoints serve more than one requirement. It reads the plan tables in `docs/plan/P1.md` to `P8.md`, `docs/api/endpoints.csv`, and the issues created from them. It does not audit the data model (`docs/design/data-model.md`), the contract text (`PLAN.md` section 7, `docs/api-conventions.md`) or the UI; those documents carry their own open questions.

Definitions used below:

- **Primary** - the ID in a row's `primary_requirement` column. The row's controller and its `owner` build it.
- **Secondary only** - the ID appears in some row's `requirements` list but is never a `primary_requirement`, so its issue carries a checkbox for an endpoint another ID owns.
- **No route** - the ID appears in no row of `endpoints.csv`. Its issue carries an end-to-end checklist instead of route checkboxes.

## 1. Headline

| Measure | Value |
|---|---:|
| Requirement IDs | 115 (104 mandatory, 11 bonus) |
| Endpoint rows | 141 (123 mandatory, 16 bonus, 1 convenience, 1 dev-only) |
| Mandatory IDs with a primary endpoint | 77 |
| Mandatory IDs with a secondary-only endpoint | 10 |
| Mandatory IDs with no endpoint | 17 |
| Bonus IDs with an endpoint | 10 |
| Bonus IDs with no endpoint | 1 |
| Mandatory issues open | 104 of 104, one per ID |
| Structural defects found | 0 |

All 104 mandatory IDs are tracked as issues, and every one of them either has an endpoint or an e2e checklist. The three gap classes above are deliberate and are listed in full in sections 4 to 6.

## 2. Endpoint inventory

| Class | Rows | Meaning |
|---|---:|---|
| `section8-mandatory` | 110 | the brief's section 8 row, mandatory |
| `section8-optional` | 9 | the brief's section 8 row, bonus scope |
| `added-mandatory` | 13 | a mandatory ID the brief gives no path (PLAN 1) |
| `added-bonus` | 7 | a bonus ID the brief gives no path (PLAN 1) |
| `convenience` | 1 | `GET /api/tags`, for BLG-08 |
| `dev-only` | 1 | `POST /api/payments/:id/reconcile`, flag-gated |
| **Total** | **141** | 123 mandatory + 16 bonus + 1 + 1 |

All 141 method+path pairs are unique. No row has an empty `requirements` or `primary_requirement` value. The 141 rows cite 97 distinct requirement IDs, and every cited ID exists in the plan tables.

By mandatory citations per row: 104 rows cite one mandatory ID, 20 cite two, 1 cites three (`GET /api/flights/search`), and 16 cite none because they are bonus rows. That yields 147 route checkboxes across the 104 mandatory issues for 125 mandatory rows.

## 3. Mandatory coverage by lane

| Lane | Mandatory | Primary endpoint | Secondary only | No route | Bonus | Bonus with endpoint |
|---|---:|---:|---:|---:|---:|---:|
| P1 | 17 | 10 | 1 | 6 | 2 | 2 |
| P2 | 12 | 9 | 1 | 2 | 2 | 1 |
| P3 | 12 | 9 | 1 | 2 | 1 | 1 |
| P4 | 9 | 6 | 3 | 0 | 1 | 1 |
| P5 | 13 | 8 | 1 | 4 | 2 | 2 |
| P6 | 11 | 8 | 2 | 1 | 1 | 1 |
| P7 | 15 | 13 | 1 | 1 | 1 | 1 |
| P8 | 15 | 14 | 0 | 1 | 1 | 1 |
| **Total** | **104** | **77** | **10** | **17** | **11** | **10** |

## 4. The 17 mandatory IDs with no endpoint

| ID | Lane | Module | Points | Title |
|---|---|---|---:|---|
| ACC-10 | P1 | Accounts & Admin | 2 | Redirect guests to login and back |
| ACC-18 | P1 | Accounts & Admin | 1 | Seed the admin account |
| FLT-30 | P3 | Flights | 1 | Flight status and searchability |
| GEN-02 | P1 | Cross-cutting | 1 | Field-level validation messages |
| GEN-03 | P2 | Cross-cutting | 1 | Confirm destructive actions |
| GEN-04 | P2 | Cross-cutting | 1 | Friendly empty states |
| GEN-05 | P1 | Cross-cutting | 1 | Pagination at 10 rows |
| GEN-06 | P3 | Cross-cutting | 2 | Local time zones on flight times |
| GEN-11 | P1 | Cross-cutting | 2 | Booking lifecycle transitions |
| GEN-13 | P1 | Cross-cutting | 2 | Backend-enforced validation and hashed passwords |
| GEN-14 | P5 | Cross-cutting | 2 | Information architecture |
| GEN-15 | P5 | Cross-cutting | 2 | Intuitive interface and workflows |
| GEN-16 | P5 | Cross-cutting | 2 | Feedback and responsive layout |
| GEN-17 | P5 | Cross-cutting | 2 | Visual consistency |
| HTL-17 | P6 | Hotels | 2 | Confirm reservation and reference |
| ITN-09 | P8 | Itineraries | 2 | Group consecutive days by city |
| PAY-04 | P7 | Payments & Policies | 1 | Single platform currency |

The list matches `PLAN.md` section 3 exactly. It is not one kind of gap:

- 13 IDs need behaviour that no route exposes: ACC-10, ACC-18, FLT-30, GEN-02 to GEN-06, GEN-11, GEN-13, HTL-17, ITN-09 and PAY-04. Each issue carries an e2e checklist written from the requirement text, so the work is testable without an endpoint.
- GEN-14 to GEN-17 (P5, 8 points) are the documentation subset of the four design requirements: the M1 artifact is `docs/api-conventions.md` plus the curated Swagger, with full delivery in M2 (`PLAN.md` section 2). Their issues state that scope.

17 of the 104 issues carry the e2e checklist instead of route checkboxes.

## 5. The 10 mandatory IDs covered only through a sibling endpoint

Each of these appears in a row whose `primary_requirement` is a different ID in the same lane. The endpoint exists and is built by the primary ID's owner; the issue for the secondary ID carries the same checkbox, so both issues can claim the endpoint.

| ID | Lane | Title | Endpoint (primary) |
|---|---|---|---|
| ACC-05 | P1 | Login lockout after five failures | `POST /api/auth/login` (ACC-04) |
| ACC-16 | P2 | Suspend and reactivate users | `PATCH /api/admin/accounts/:id/suspend`, `PATCH /api/admin/accounts/:id/reactivate` (ACC-15) |
| FLT-08 | P3 | Extra baggage pricing and limits | `PUT /api/airlines/:id/baggage-policy` (FLT-04) |
| FLT-12 | P4 | Round trip, passenger types and cabin filter | `GET /api/flights/search` (FLT-11) |
| FLT-15 | P4 | Price filter and sorting | `GET /api/flights/search` (FLT-11) |
| FLT-21 | P4 | Booking summary before payment | `POST /api/flight-bookings` (FLT-19) |
| HTL-10 | P5 | Cancellation tiers | `PUT /api/hotels/:id/policies` (HTL-09) |
| HTL-12 | P6 | Hotel filters and sorting | `GET /api/hotels/search` (HTL-11) |
| HTL-18 | P6 | Atomic room hold for 10 minutes | `POST /api/hotel-bookings` (HTL-16) |
| BLG-09 | P7 | Search posts by keyword | `GET /api/posts` (BLG-02) |

This is a coordination gap, not missing work. The risk is a double "done": the secondary ID's issue gets checked when the primary's PR merges, or neither owner checks it because both assume the other did. The endpoint's PR belongs to the primary issue; the secondary issue should link that PR and close on its acceptance checks, not on a second implementation.

## 6. Endpoints shared by two or more mandatory IDs

21 of the 125 mandatory rows serve more than one mandatory ID: 20 serve two, `GET /api/flights/search` serves three. The primary column is the ID that owns the endpoint; the others are acceptance checks on the same route.

| Endpoint | Owner | Primary | Also cites |
|---|---|---|---|
| `PATCH /api/admin/accounts/:id/reactivate` | P2 | ACC-15 | ACC-16 |
| `PATCH /api/admin/accounts/:id/suspend` | P2 | ACC-15 | ACC-16 |
| `POST /api/auth/login` | P1 | ACC-04 | ACC-05 |
| `GET /api/auth/me` | P1 | ACC-04 | ACC-19 |
| `POST /api/auth/refresh` | P1 | ACC-19 | ACC-06 |
| `GET /api/posts` | P7 | BLG-02 | BLG-09 |
| `PATCH /api/posts/:id` | P7 | BLG-04 | BLG-08 |
| `POST /api/posts/:id/images` | P2+P7 | BLG-10 | GEN-08 |
| `GET /api/admin/reports` | P2 | GEN-09 | GEN-10 |
| `PUT /api/airlines/:id/baggage-policy` | P3 | FLT-04 | FLT-08 |
| `POST /api/flight-bookings` | P4 | FLT-19 | FLT-21 |
| `PATCH /api/flights/:id/cabins/:cabinId` | P3 | FLT-04 | FLT-05 |
| `GET /api/flights/search` | P4 | FLT-11 | FLT-12, FLT-15 |
| `POST /api/hotel-bookings` | P6 | HTL-16 | HTL-18 |
| `PUT /api/hotels/:id/policies` | P5 | HTL-09 | HTL-10 |
| `PATCH /api/hotels/:id/rooms/:roomId/availability` | P5 | HTL-05 | HTL-06 |
| `GET /api/hotels/search` | P6 | HTL-11 | HTL-12 |
| `POST /api/activities/:id/images` | P2+P8 | ITN-12 | GEN-08 |
| `PATCH /api/itineraries/:id` | P8 | ITN-01 | ITN-20 |
| `GET /api/itineraries/:id/budget-summary` | P8 | ITN-14 | ITN-18 |
| `GET /api/itineraries/public/search` | P8 | ITN-20 | ITN-21 |

No row has two owners and no row is missing an owner. The two joint rows are the documented GEN-08 splits (`PLAN.md` section 2): post images belong to P2+P7, activity images to P2+P8, and in both the media service itself is P2's primitive.

## 7. Bonus coverage

The 11 bonus IDs map to 16 endpoints: ACC-02 (2), ACC-07 (2), BLG-13 (1), BON-01 (1), BON-02 (3), FLT-27 (1), FLT-28 (2), HTL-26 (1), ITN-27 (2), ITN-28 (1). GEN-01-B has no endpoint because it is the email channel on the notifications GEN-01 already writes.

Total IDs with no route, mandatory and bonus, is 18: the 17 above plus GEN-01-B. The issue importer validates all 18.

No bonus issue is open. `pwsh ./scripts/open-issues.ps1 -Bonus` opens the 11 when the bonus is unlocked, in the order in `docs/plan/README.md`.

One documentation conflict: `PLAN.md` section 0.1 item 7 says "GEN-01-B stays a comment on GEN-01", while section 3 says the 11 bonus issues include GEN-01-B. The approved issue set follows section 3, and `docs/plan/README.md` lists GEN-01-B as bonus 8. Section 0.1 item 7 is stale and should be corrected the next time `PLAN.md` is edited; this report does not edit it.

## 8. Checks that found no gap

| Check | Measured |
|---|---|
| Rows and unique method+path | 141 and 141 |
| Cited IDs that exist in the plans | 97 of 97 |
| Primary requirements that exist in the plans | 141 of 141 |
| Primary ID kind vs row class conflicts | 0 |
| Rows citing a lane their `owner` does not cover | 0 |
| Mandatory IDs carried only by bonus-class rows | 0 |
| Dependency references that resolve | 184 of 184 |
| Requirement partition | 104 + 11, no duplicate, no unowned |
| Points | 169 mandatory + 21 bonus = 190 |
| Routes per owner vs `docs/plan/README.md` | 17 / 20+2 / 16 / 8 / 14 / 12 / 24+1 / 28+1, match |
| Issues vs mandatory IDs | 104, 0 missing, 0 extra, 0 duplicate |
| Issue state, milestone, labels | all open, all M1, 3 labels each, 0 wrong |
| Route checklists vs `endpoints.csv` | 147 checkboxes, 0 mismatched sets |
| E2e checklists | 17, exactly the no-route mandatory IDs |

`pwsh ./scripts/open-issues.ps1 -DryRun` re-asserts the totals (115 IDs, 104 + 11, the lane points, 190 points, 141 rows, owner coverage and the 18 no-route IDs) and fails on drift. The primary/secondary split in this file is a point-in-time count, not an assertion in that script.

## 9. Limits

- The route table is the contract: `endpoints.csv`. A requirement whose endpoint is missing from the CSV would be invisible here, so the CSV and `PLAN.md` section 1 were reconciled first; they agree at 141.
- `docs/design/data-model.md` has 12 open questions that block field-level work. They are data-model decisions, not coverage gaps, and are tracked there rather than duplicated here.
- The TA is not a collaborator yet; read access is added after the team, not before. This affects visibility, not coverage.
