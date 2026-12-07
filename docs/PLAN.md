# Milestone 1 — Travel Planning & Booking Platform (v5.8)

8 members, all active, Sayed (P1) leads · NestJS + MongoDB Atlas · backend only · M1 deadline Fri 20/11/2026, M2 Fri 11/12/2026. Re-baselined 17/11/2026: no code existed, so section 4 starts there.
Ground truth, in order: **Requirements.xlsx** (section 14 of the brief makes it authoritative for individual requirements; 104 Mandatory + 11 Bonus), the 14 page renders in docs/requirements/Project Description PNGs, the four reference CSVs. docs/requirements/Project Description Markdown/Project_Description.md is a lossy conversion of the PDF: the raw text dropped FLT-23's PDF e-ticket, PAY-01's stored currency, ACC-13's admin-set temporary password, FLT-29's seats remaining and ACC-04's role home page, and all five are restored inline in that file and marked *from the workbook*. Keep those annotations, and where the file is thinner than the workbook, the workbook wins.
Links live only inside the PDF: workbook 17WYE0p9EHUn-GUDrtqtCAekhqecOX8H1 · datasets 1SlKUTRqlHuBJAMC-Z-QOZzSrzKpGHT_TgQUI5gVm-BA · fxratesapi.com

## 0. Revision log

### 0.1 What this session decided (17/11)

1. **All 104 mandatory requirements are in scope for Friday.** The order is vertical, not module-by-module: auth, then flight search, hold, PaymentIntent, webhook, confirm, green by Wednesday 18:00, with hotels in parallel from Wednesday morning rather than after flights.
2. **Gate A is 17/11 22:00, not 18:00:** repo, Atlas, contracts, seed, auth core, the shared primitives and all schemas. No empty module shells; each owner creates their module with its first real endpoint.
3. **Green has one meaning** (4.1): one command, one database, one runner, the summary pasted into the issue.
4. **Cut-offs:** mandatory work stops Thursday 12:00, bonus Thursday 18:00, the release candidate is tagged Thursday 22:00, and Friday is fixes and submission only.
5. **No lane drops.** Every lane keeps its IDs; work is not moved between lanes or dropped. The Thursday ladder (4.2) is the only scope lever, and it removes scope, not people. An owner change is recorded in `docs/plan/README.md` and the lane headers, not by moving IDs between lanes.
6. **Sayed runs the gate alone; there is no deputy.** If Sayed is unavailable the gate slips rather than the runner changing.
7. **docs/api/endpoints.csv is the contract table:** 145 rows, one per endpoint, with method, path, requirements, owner, module and class. The issue script opens one issue per mandatory requirement ID (104) with that ID's endpoints as a checklist; the 11 bonus issues (including GEN-01-B) open when the bonus is unlocked.
8. **Bonus is gated per owner.** Nobody starts a bonus until their own mandatory endpoints are merged and e2e green. Order: BLG-13, HTL-26, BON-02, ITN-28, BON-01, ACC-07, ACC-02, GEN-01-B, ITN-27, then FLT-27 and FLT-28 last. A bonus that blocks a mandatory merge is abandoned that day.
9. **"Optional" in section 8 means bonus.** It is never mandatory scope.
10. **Commit 1:** the documents, README, AI_PROMPTS.txt, .gitignore, .env.example and .gitattributes. .gitignore lands before the first git add so the 12 MB of page renders never enter history; the four CSVs move to backend/seed/data/; .gitattributes sets * text=auto plus explicit binary attributes for pdf, xlsx and png.
11. **One contract rule replaces the old ban:** section 7 is the shared contract for every developer, and deviating from it is a bug.
12. **The requirements Markdown gets a banner** saying the workbook wins, plus the five gaps patched (FLT-23, PAY-01, ACC-13, FLT-29, ACC-04), and every lane file quotes Requirements.xlsx.

### 0.2 What v5.7 fixed (17/11)

1. **Schedule re-baselined.** Nothing was built by 17/11. Section 4 now runs 17-20/11, and the cut order is a standing rule rather than end-of-week triage.
2. **The workbook is the source.** Requirements.xlsx is authoritative (brief section 14) and the Markdown rendering loses detail. Five mandatory details are restored: the e-ticket PDF (FLT-23), the stored payment currency (PAY-01), the admin-set temporary password (ACC-13), seats remaining per cabin (FLT-29) and the role returned at login (ACC-04).
3. **FLT-23 needs a PDF e-ticket.** One PDF utility, owned by P4 and reused by P5 for ITN-28.
4. **PAY-01 as written:** payments and refunds store `currency`; a failed payment releases nothing; the user retries until the hold expires; expiry releases inventory and cancels the PaymentIntent.
5. **room_nights loses its TTL index.** A TTL deletes a held row at its expiry, slightly before the sweep marks the booking Expired, and a late webhook then confirms a stay whose inventory is already gone. The sweep deletes; confirm asserts the row count.
6. **Availability ignores lapsed holds.** A row occupies its room when state is booked, or when state is held and expiresAt is still ahead, so the 30-second sweep lag cannot offer a room that is not free.
7. **The counter table loses its "fail" row.** Only expiry releases seats.
8. **FLT-27 changes every segment or none,** so changePending holds one target per segment.
9. **Reconcile is gated by a flag and authorisation,** not by sk_test_, which test mode makes permanently true.
10. **The webhook is in the auth matrix** as signature-only, outside the session guard.
11. **ITN-21 wording fixed:** public search returns itineraries whose visibility is public and which are not hidden and whose owner is active, not "published" ones.
12. **Minor units are per currency.** JPY has no decimals, so a fixed x100 breaks every JPY budget entry.
13. **Flight completion has a trigger:** departure passed. No requirement defines one, so ADR-0007 records the choice.
14. **Refund preview has an endpoint:** POST .../cancel with {confirm:false} returns the amount and changes nothing.
15. **ACC-16 suspension is stated** separately from ACC-12 deactivation.
16. **Three error codes added:** ACCOUNT_HAS_ACTIVE_BOOKINGS, CAPACITY_BELOW_BOOKED, REVIEW_NOT_ELIGIBLE.
17. **Attractions get a reference collection,** and the CSV sample has 8 rows, not 5.
18. **Route order covers four controllers,** not just days/reorder.
19. **docs/api-conventions.md and section 7 are one contract in two places,** reconciled so they no longer disagree, with section 7 winning any difference.
20. **Section 1.1's highlights are verified:** 11 yellow regions on pages 1, 3, 6, 7, 8, 9 and 10, sitting on requirement-ID cells.

### 0.3 What v5.6 fixed (11/11)

1. The hotel hold transaction never inserted the booking document, only the room_nights. Fixed in 8.3.
2. The two flight-booking endpoints had no stated contract. POST /api/flight-bookings/hold creates the Pending Payment booking; POST /api/flight-bookings attaches passengers and baggage and fixes the total, and acceptance plus the PaymentIntent are PAY-02 and PAY-01. Stated in 6 and 8.1b.
3. The webhook needs the raw request body. NestJS parses JSON by default, so signature verification fails on every event unless the raw body is preserved. Stated in 8.4.
4. Gate 1 on 12/11 18:00 required auth merged while the lane scheduled auth on 12-13/11. Auth core moves to 11-12/11.
5. The 15/11 vertical slice required the webhook in e2e while the schedule put it on 16/11. The webhook lands 15/11; 16/11 is refunds, reconcile and the fare delta.
6. FLT-08 was garbled: the airline caps the number of extra bags per passenger and each extra bag has the cabin's free-allowance weight, not the other way round.
7. HTL-12 filters were missing: inclusive min and max on the cheapest qualifying room's nightly price, minimum average rating with unrated hotels excluded, sort by price or rating.
8. HTL-11 inputs were missing: city or country, dates, guests, rooms defaulting to 1.
9. ITN-21 public search was underspecified: keyword in title, country or city, duration min/max, country or city filter, and the clone contents.
10. HTL-23 makes the rating required and the review text optional; the plan implied both were required.
11. Indexes were wrong or missing: the flight search compound index put a range field before an equality field, and there were none for hotel search, room_nights by hotel and date, seats by booking, reviews by hotel, sessions by user, payments by booking or posts.
12. BLG-09 orders by likes + comments, which is a computed sum and cannot be indexed. Posts now carry a stored score, indexed with status and createdAt.
13. "As before" referred to collections from documents that no longer exist. Every collection is now spelled out.
14. The GEN-01/07/08 split (P2 owns the endpoints, P1 the primitives) had been dropped, and GEN-08's hotel and airline endpoints sit in P3 and P5 controllers while P2 owns the ID. Both stated in 2.
15. The FX cache had two owners: P1 in the prerequisites, P8 in the lane. P1 builds it, P8 consumes it for ITN-18.
16. BON-02 was scheduled before ITN-21 existed; the itinerary half moves to 16/11.
17. The plan had no module map, no glossary, no ADRs, no error-code list, no date-interpretation contract, no payment idempotency rule and no index table. All added.
Carried from v5.3 to v5.5: transactional inventory with withTransaction, held + heldSeats, hotel confirm unsetting expiresAt, derived-truth invariant, guard disambiguation, provider admin guard, seeded moderator for the review demo, merge commit for develop to main, the eleven-location highlight audit, 123 mandatory + 16 bonus endpoints.

## 1. Scope arithmetic and the endpoint inventory
Workbook: 104 mandatory requirements (169 points), 11 bonus (21 points). H=3, M=2, L=1.
Section 8 lists 119 endpoint rows: 110 mandatory + 9 marked Optional.
Section 8.10 names five supporting services with no prescribed paths: content reporting, media uploads, notifications, exchange-rate retrieval, administrative audit records. Section 14 repeats that additional entities, endpoints, services and components are allowed when technically justified. The additions below are the part of the contract section 8 leaves to the team.
13 additions are needed because a mandatory ID has no path in section 8:
1 POST /api/reports (GEN-09)
2-4 GET /api/notifications, PATCH /api/notifications/:id/read, PATCH /api/notifications/read-all (GEN-01)
5 GET /api/reference/exchange-rates (section 8.10, ITN-18)
6-8 GET /api/reference/countries, /cities, /currencies (GEN-12; airports already exist as GET /api/airports, FLT-02)
9 PATCH /api/admin/content/:type/:id/hide (GEN-10; section 8 lists only DELETE)
10-11 POST /api/hotels/:id/images and DELETE /api/hotels/:id/images/:imageId (GEN-08, 5 per hotel)
12 POST /api/airlines/:id/logo (GEN-08, 1 per airline)
13 POST /api/auth/refresh (ACC-19, ACC-06)
Mandatory endpoints = 110 + 13 = 123.
Bonus endpoints = 16: the 9 Optional rows (verify-email, forgot-password, reset-password, change-flight, seat, review reply, itinerary booking link, itinerary PDF, post itinerary) plus 7 with no section 8 row: POST /api/auth/resend-verification (ACC-02), GET /api/flights/:id/seats (FLT-28), DELETE /api/itineraries/:id/bookings/:bookingId (ITN-27), GET /api/admin/analytics (BON-01), GET, POST and DELETE /api/favourites/:id (BON-02: GET /api/favourites, POST /api/favourites, DELETE /api/favourites/:id).
The 9 Optional rows cover 8 of the 11 bonus IDs. The other three: GEN-01-B needs no endpoint because it is the email channel on the notifications GEN-01 already writes; BON-01 and BON-02 are the five bonus endpoints above.
Plus 1 convenience endpoint (GET /api/tags, for BLG-08 tag browsing), 1 dev-only tool (POST /api/payments/:id/reconcile, gated by ENABLE_PAYMENT_RECONCILE plus ownership or admin), and 4 post-contract additions reconciled in `endpoints.csv` and `openapi.json`: GET /api/admin/providers (ACC-13/15), DELETE /api/airlines/:id/logo (FLT-01/GEN-08), GET /api/flights (FLT-03/05/29), and operational GET /api/health (§7.3 / GEN-12).
Total 145 paths: 126 mandatory, 16 bonus, 1 convenience, 1 operational, 1 dev-only.
Re-verified 17/11 against section 8 of the brief: 119 rows, 110 mandatory + 9 Optional, no duplicate method+path; the additions above are absent from section 8; the 9 Optional rows cover 8 of the 11 bonus IDs.
docs/api/endpoints.csv is that table in machine form: 145 rows, sorted by module then path, with the class of every row (section8-mandatory, section8-optional, added-mandatory, added-bonus, convenience, added-operational, dev-only). It is the input to the issue script and the list the Swagger audit is run against.
Not additions, because section 8 already covers them: GET /api/flights/:id (FLT-17, including baggage allowance and the airline cancellation policy), GET /api/bookings/:type/:id/policies and POST /api/bookings/:type/:id/accept-policies (PAY-02), GET /api/admin/audit-logs (GEN-07), GET /api/airports (FLT-02, the IANA time zone source), GET /api/tags/:tag/posts (BLG-08), GET /api/users/me (ACC-11), which sits beside GET /api/auth/me.
Attractions are seeded because section 5.1 requires the dataset, but ITN-10 activities are free-form (name, description, optional time, optional cost) and never reference an attraction id, so there is no attractions endpoint.
Numbering gaps are real: ACC-03, FLT-07/10/13/14/16/18/20/24, HTL-07/13/14/19 (HTL-25 does not exist), ITN-02/04/06/11/13/15/17/19/22/23/24, BLG-11. Do not invent them.

## 1.1 Highlight audit
The PDF states on page 1 that its own changes are highlighted in yellow. Verified 17/11 from the page renders: 11 regions, on pages 1, 3, 6, 7 (four), 8, 9 (two) and 10; pages 2, 4, 5 and 11-14 carry none. The highlight sits on the requirement-ID cell, plus two prose passages (the page-1 note and the provider-deactivation paragraph). "Newest requirements" is an inference from that, not a claim the document makes; the ID set below is exact.
| Highlight | Page | Implemented in | Test |
|---|---|---|---|
| Each airport includes its IANA time zone in Airports.csv; supported currencies are the codes in Countries.csv | 3 | airports.timeZone from the CSV (P3); reference/currencies derived from the file (P1) | airport response carries the IANA zone; an unlisted currency returns 400 |
| ACC-01 POST /api/auth/register | 6 | auth | register, duplicate email 409, password rules |
| ACC-04, ACC-19 GET /api/auth/me with httpOnly cookies | 7 | sessions | no token in JS storage; /auth/me returns the user from the cookie |
| PATCH /api/admin/providers/:type/:id/deactivate and /reactivate (ACC-15) | 7 | admin | hidden from search, booking 409, Confirmed bookings still open |
| Provider deactivation paragraph: separate from moderator suspension, hidden from search, cannot be booked, Confirmed bookings valid, affected parties notified | 7 | admin + notifications | same e2e plus the notification |
| FLT-02 GET /api/airports | 7 | flights catalog | read-only list, IANA zones, flight creation accepts only these airports |
| HTL-09, HTL-10 PUT /api/hotels/:id/policies | 8 | hotels | writes check-in and check-out times plus tiers; duplicate daysBefore 400 |
| ITN-25 GET /api/itineraries/:id/hotels | 9 | itineraries | city group dates, guests and rooms drive hotel search |
| BLG-02, BLG-09 GET /api/posts | 9 | blog | published only, ordered by interaction score, newest tie-break |
| BLG-08 GET /api/tags/:tag/posts | 10 | blog | tag filter; 5-tag cap on write |

## 2. Ownership (190 points, average 24)
| # | Owner | Mandatory | Bonus | Points |
|---|-------|-----------|-------|--------|
| P1 | Team leader + Platform + Auth primitives + reference data | ACC-01/04/05/06/07a/08/09/10/11/12/18/19, GEN-02/05/11/12/13 | ACC-02, ACC-07 | 30 |
| P2 | Admin + Moderation + Mail + Media | ACC-13/14/15/16/17, GEN-01/03/04/07/08/09/10 | GEN-01-B, BON-01 | 21 |
| P3 | Flights catalog + Seats + Moderator views | FLT-01/02/03/04/05/06/08/09/17/29/30, GEN-06 | FLT-28 | 21 |
| P4 | Flight search + booking + Change | FLT-11/12/15/19/21/22/23/25/26 | FLT-27 | 22 |
| P5 | Hotels catalog + PDF | HTL-01/02/03/04/05/06/08/09/10, GEN-14/15/16/17 (8 pts, M1 partial) | BON-02, ITN-28 | 25 |
| P6 | Hotel search + booking + reviews | HTL-11/12/15/16/17/18/20/21/22/23/24 | HTL-26 | 23 |
| P7 | Payments + Blog | PAY-01/02/03/04, BLG-01..10,12 | BLG-13 | 21 |
| P8 | Itineraries | ITN-01/03/05/07/08/09/10/12/14/16/18/20/21/25/26 | ITN-27 | 27 |
The partition is exact and can be checked: 17 + 12 + 12 + 9 + 13 + 11 + 15 + 15 = 104 mandatory IDs, none twice; 2 + 2 + 1 + 1 + 2 + 1 + 1 + 1 = 11 bonus IDs. Endpoint ownership follows requirement ownership. Recomputed 17/11 against the workbook: 104 rows and 169 points, 11 bonus rows and 21 points, no duplicate or unowned ID, every dependency resolves to an existing ID, and the per-owner totals above reproduce exactly.
Two splits that would otherwise cause collisions:
- GEN-01, GEN-07 and GEN-08: P1 builds the notification writer and the audit writer as primitives; P2 owns the notification endpoints, the report endpoints and the media service (validation, storage, URL). P2 also owns the post and activity image endpoints, which sit in the blog and itinerary controllers.
- GEN-08's hotel image and airline logo endpoints sit in P5's and P3's controllers because they are subresources of those modules; they call P2's media service and add no validation of their own.
GEN-14 to GEN-17: P5, M1 artifact is docs/api-conventions.md plus the curated Swagger, full delivery in M2.
Cross-owner dependencies that must be scheduled, not discovered:
- P2 creates moderators bound to a provider, so POST /airlines (P3) and POST /hotels (P5) must exist by Gate A on 17/11.
- P8 needs hotel search (P6) for ITN-25 and flight search (P3/P4) for ITN-26.
- P4 needs the refund and fare-delta helper from P7 by 18/11.
- P7 needs the booking shape from P4/P6 by 17/11, which is why the schemas land at Gate A.
- P1 owns the reference collections, the currency list and the FX cache; P8 consumes the FX cache for ITN-18 (including exposing `GET /api/reference/exchange-rates` over P1's FX service) and does not build a second cache.
Sayed (P1) is team leader (repo, Atlas, PR reviews, conflict verification, release merge). P7 owns the Stripe account and is the only member running stripe listen.

## 2.1 Module map and shared primitives
16 feature modules, from section 1.1's list: auth, users, admin, reference, airlines, flights, flight-bookings, hotels (rooms included), hotel-bookings, reviews, payments, itineraries, blog, notifications, media, audit.
Six primitives and one service are cross-cutting and each exists in exactly one place. Deleting any of them puts the same logic in 20 call sites, which is why they are built first and owned by one person.
| Primitive | Interface | Owner |
|---|---|---|
| TransactionRunner | run(fn(session)): wraps withTransaction, retries transient errors, always passes the session | P1 |
| ErrorFilter | the single exception filter and the error envelope | P1 |
| Pagination | pageQuery and the {data, meta} envelope | P1 |
| Timezone | toUtcRange(localDate, ianaZone) and format(instant, ianaZone) | P1 |
| NotificationWriter | notify(userId, type, payload): in-app row plus a queued email | P1 |
| AuditWriter | record(actorId, action, targetType, targetId, metadata) | P1 |
| MediaService | store(file, ownerType, ownerId): magic-byte check, count cap, URL | P2 |
Rule: no module re-implements any of these. P1 merges the six primitives as one PR by 17/11 18:00 so nobody codes a local copy while waiting.
The inventory repositories take the session as a required first argument, not an optional one. An optional session is what lets a write slip outside the transaction and look successful.
docs/design/modules.md states the interface of each of those modules alongside section 7 for the owner who works on it. It adds no endpoints, fields or rules; where it disagrees with section 7, section 8 or api-conventions.md, those win and the difference is a bug.

## 3. Prerequisites
MongoDB Atlas (Sayed, 17/11, 30 min): free M0, eu-west or me-south; a read-write user (not admin); Network Access 0.0.0.0/0 or the team IPs; Connect > Drivers > SRV string with the database name in the path; share privately; MONGODB_URI in backend/.env, .env gitignored, .env.example with names only. One shared database (section 8.11); travel_e2e only for automated tests. M0 is a three-node replica set, so multi-document transactions are available and the inventory design depends on them. Verify with npm run seed then Browse Collections.
Stripe (P7, 17/11, 30 min): Test mode; sk_test_ and pk_test_ in .env only; winget install Stripe.StripeCLI; stripe login; stripe listen --forward-to localhost:3000/api/payments/webhook. The CLI issues its own signing secret, printed at startup and readable with stripe listen --print-secret; it is per device and account, it is not the dashboard endpoint secret, and it changes if the team later registers a real endpoint. Read it into STRIPE_WEBHOOK_SECRET and re-read it if verification fails. Only one member runs the forwarder. `POST /api/payments` creates a PaymentIntent (`payment_method_types: ['card']`) and returns `{ paymentId, clientSecret, status }` for Stripe Elements (M2); for M1 Swagger/e2e demos, confirm it via Stripe CLI (`stripe payment_intents confirm ... --payment-method=pm_card_visa`) or a Stripe test helper rather than hardcoding server-side confirmation into `POST /api/payments`. Test card 4242 4242 4242 4242.
Mail (P2, 17/11, 1h): nodemailer, SMTP when MAIL_HOST is set, file outbox under backend/tmp/outbox otherwise. Sending never fails the request; delivery status on the notification row; retry every 5 minutes. Links use APP_BASE_URL.
FX (P1): FXRatesAPI, GET https://api.fxratesapi.com/latest?base=USD, returns {success, date, base, rates} with no API key (claimed re-verified 11/11/2026: success true, 180 currencies; not re-checked on 17/11, so call it once before the build depends on it). Section 6.5 requires this API by name and requires invalid codes, unavailable rates and request failures to be handled. Request only the codes in Countries.csv, cache one fetch per day in the shared database, and let the read path refresh on demand under a lease when the cache is older than 24 hours.
Datasets: Countries.csv (code,name,currency), Cities.csv (city_id,name,country_code), Airports.csv (iata_code,name,city_id,country_code,time_zone), Attractions.csv (attraction_id,name,city_id). The provided files have 8 rows each, not 5: read UTF-8, strip CR and any BOM, keep the CSV key as a string _id, and expect non-ASCII (Römerberg). Evaluation runs the full files. Reference collections use the CSV key as a string _id. In the repo the four files live at backend/seed/data/, not at the root.
GitHub (Sayed, 17/11): main + develop protected; 104 mandatory issues opened by script from the workbook, one per requirement ID, each carrying its endpoints from docs/api/endpoints.csv as a checklist, and the 17 IDs with no endpoint (ACC-10, ACC-18, FLT-30, GEN-02..06, GEN-11, GEN-13..17, HTL-17, ITN-09, PAY-04) carrying an e2e checklist instead; the 11 bonus issues opened on unlock, GEN-01-B among them with no endpoint, labelled by module and owner, milestone M1; PR template with requirement IDs, self-check and the AI prompt; .gitignore; .gitattributes with AI_PROMPTS.txt merge=union; docs/requirements, docs/api, docs/adr, docs/design; GLOSSARY.md at the root; the section 10.1 tree with frontend/ as a placeholder. Commit 1 contains the documents, README, AI_PROMPTS.txt, .gitignore, .env.example and .gitattributes; .gitignore is written before the first git add so the page renders never enter history; .gitattributes sets * text=auto plus binary attributes for pdf, xlsx and png.

## 4. Schedule and gates (re-baselined 17/11/2026)

All 104 mandatory requirements are in scope for Friday. The order is vertical, not module-by-module: auth, then flight search, hold, PaymentIntent, webhook, confirm, green by Wednesday 18:00, with hotels in parallel from Wednesday morning rather than after flights. If the slice is not green, the response is hours and the Thursday ladder, not a change of plan.

Checkpoints:
- **17/11 22:00, Gate A**: repo, Atlas, contracts, seed, auth core, the shared primitives and all schemas. Owners do not wait for empty module shells; each owner creates their module with its first real endpoint.
- **18/11 18:00, Gate B**: green, in the only sense 4.1 allows.
- **19/11 12:00 mandatory cut-off**: mandatory work that is not merged stops here and falls to 4.2.
- **19/11 18:00 bonus cut-off.**
- **19/11 22:00 release candidate**, tagged after the full e2e suite and the race runs.
- **20/11 fixes only**, merge to main, submit. The submission hour is confirmed with the TA.

A cut-off stops new work; it locks nothing.

### 4.1 Green

`npm run e2e:vertical` exits 0 on `develop`, after the slice's PRs are merged, and the run summary is pasted into the Gate B issue. Nine specs:
1. register, then login sets httpOnly cookies;
2. one-way search returns priced cabins;
3. hold three seats;
4. 21 parallel holds on five seats yields five, and the counter invariant holds;
5. complete the booking, then POST /api/payments returns a PaymentIntent;
6. the webhook confirms the booking from a payload signed with Stripe's test helper, so the spec never depends on `stripe listen`;
7. confirm leaves available = capacity - booked - held;
8. payment before policy acceptance is refused;
9. cancel refunds per tier.

The run creates and seeds a **fresh travel_e2e database** and sets ENABLE_SCHEDULER=false, so the hold sweep cannot expire inventory mid-spec. The shared database is never a test target. Sayed runs it at 17:45 on Wednesday. There is no deputy: if Sayed is unavailable, the gate slips.

### 4.2 The ladder

It applies to what is not merged at the Thursday 12:00 mandatory cut-off, and only after work has been redistributed inside a lane. In order:
1. **GEN-14..17**, 4 IDs, 8 points, no M1 code.
2. **HTL-23/24 reviews**, 2 IDs, 3 points.
3. **ITN-25/26**, 2 IDs, 4 points.
4. **Blog**, 11 IDs, 13 points, 9 of them Low.

Blog is last because it is the largest single prize for the shallowest work. Nobody drops a lane: the ladder removes scope, not people. Never cut holds, tier refunds, ownership, webhook verification or the seed.

| Date | Mandatory | Bonus (gated per owner) |
|---|---|---|
| 17/11 | contracts, repo, 104 issues from endpoints.csv, Atlas, Stripe, mail scaffold, CSV seeding, data-model.md, enums, schemas, GLOSSARY.md, ADRs; auth core; reference collections; the six primitives. Gate A 22:00 | - |
| 18/11 | catalog CRUD + policies, flight and hotel search, holds and bookings with transactions, policy acceptance, payments + webhook, confirm and cancel, admin accounts, notifications, itinerary CRUD + days, blog posts and tags. Gate B 18:00 | none before the gate |
| 19/11 | unmerged mandatory work falls to 4.2 at 12:00; e2e sweep, Swagger audit, release candidate 22:00 | 12:00-18:00, for owners whose mandatory work is merged and green |
| 20/11 | fixes only, merge to main, submit | - |

Lanes:

| Owner | 17/11 | 18/11 | 19/11 then 20/11 fixes |
|---|---|---|---|
| P1 (lead) | repo, Atlas, contracts, schemas, glossary, ADRs, issue set, branch protection; skeleton, seed, reference collections, currency list, primitives, auth core, sessions | refresh, users/me, ACC-07a, pagination, FX cache, notification and audit writers; PR reviews | Swagger audit, auth e2e, api-conventions audit, Gate B run, release, help where short |
| P2 | module skeleton, media service design | accounts admin, moderators, suspend and provider deactivate, notifications, reports, hide/delete | moderation and media e2e |
| P3 | flight, cabin and seat schemas | airlines, airports, flights + validation, cabins, baggage, tiers | catalog and seat e2e |
| P4 | DTOs, price model, transaction design, PDF utility | one-way and round-trip search, passengers, hold, completion, cancel | e-ticket PDF, change flight only if green |
| P5 | POST /hotels, hotel and room schema | hotels CRUD, rooms, windows, policies, ITN-28 reuse | curated Swagger for GEN-14..17, hotel e2e |
| P6 | booking and room_night design | hotel search, filters, available rooms, multi-room hold, confirm, cancel | reviews, HTL-08, HTL-22, overlap race e2e |
| P7 | blog schema, Stripe account, payments schema | posts, drafts, tags, comments, likes, payment endpoints, webhook, refunds | reconcile, payment and blog e2e |
| P8 | itinerary schema | CRUD, visibility, days, reorder, recalc, activities | budgets, transport, summary, FX, ITN-25/26, public + clone |

If a lane slips, cut from 4.2 in order. Non-negotiable: auth, one booking vertical with transactional inventory, the webhook, the seed, and Swagger.

## 5. Data model
users: name, email unique lowercased, passwordHash (argon2), phone, preferredCurrency (must be a code from Countries.csv), role, providerType, providerId, status, mustChangePassword, consentAcceptedAt, emailVerifiedAt, failedLoginAttempts, lockedUntil, timestamps.
sessions: userId, refreshJtiHash, lastActivityAt, expiresAt (TTL), revokedAt, ip, userAgent.
email_verifications: userId, tokenHash unique, expiresAt, usedAt. TTL.
password_reset_tokens: userId, tokenHash unique, expiresAt (30 min), usedAt, supersededAt. TTL.
airlines: name, code unique, logoUrl, isActive, baggagePolicy{freeBags, maxBagKg, extraBagPriceMinor, maxExtraBags}, cancellationTiers[{daysBefore, refundPercent}], policyVersion.
airports: _id=IATA, name, cityId, countryCode, timeZone. The IANA string comes straight from Airports.csv and is the only source for GEN-06; the list is read-only and is the only airport source flight creation and search accept (FLT-02).
flights: airlineId, flightNumber, departureAirportId, arrivalAirportId, departureUtc, arrivalUtc, durationMin, status, cabins[{_id, cabinClass, capacity, available, held, priceMinor, freeBags, maxBagKg}]. No booked field, no currency field.
seats: flightId, cabinId, seatNo, bookingId, passengerIndex.
flight_bookings: reference unique, userId, type, segments[{flightId, cabinId, cabinClass, departureUtc, arrivalUtc, priceMinor, baggage}], passengers[{name, dob, passengerType, passportNo, extraBags[{weightKg}], feeMinor, seatNo}], passengerCounts{adults, children, infants}, totalMinor, status, holdExpiresAt, held, heldSeats[{flightId, cabinId, count}], policySnapshot, policyAcceptedAt, paymentId, cancellation{feeMinor, refundPercent, refundId, at}, changeHistory[], changePending{targets[{segmentIndex, targetFlightId, targetCabinId, count}], paymentId, refundId, expiresAt} | null, createdAt, updatedAt.
hotels: name, address, cityId, countryCode, timeZone, description, photos[], starClass, amenities[], checkInTime, checkOutTime, isActive, ratingAvg, ratingCount, cancellationTiers[], policyVersion. timeZone from an airport in the same city, else from any airport in the same country, and UTC only when the country has none; the limit is documented in api-conventions.md.
rooms: hotelId, roomNumber unique per hotel, type, beds, maxOccupancy, pricePerNightMinor, isActive, availability[{from, to}], blocked[{from, to, reason}], everReserved.
room_nights: roomId, hotelId, date (YYYY-MM-DD), bookingId, state (held|booked), expiresAt (absent for booked rows).
hotel_bookings: reference unique, userId, hotelId, rooms[{roomId, roomNumber, pricePerNightMinor, nights, guests{adults, children}, subtotalMinor}], checkIn, checkOut, totalMinor, status, holdExpiresAt, policySnapshot, policyAcceptedAt, paymentId, cancellation{feeMinor, refundPercent, refundId, at}, completedAt, createdAt, updatedAt.
reviews: hotelId, bookingId unique, userId, rating 1-5, comment <=1000 optional, reply{body <=500, moderatorId, at} | null, isHidden, createdAt.
payments: bookingType, bookingId, userId, amountMinor, currency, stripePaymentIntentId unique, status, purpose (booking|fare_difference), createdAt. `currency` is stored because PAY-01 names it; the booking itself stays in the platform currency (PAY-04).
refunds: paymentId, bookingId, bookingType, amountMinor, currency, stripeRefundId unique, status (pending|refunded|failed), reason, createdAt.
webhook_events: stripeEventId unique, type, processedAt, outcome.
exchange_rates: date, base, rates{CODE: number}, fetchedAt.
attractions: _id = attraction_id, name, cityId. Seeded because section 5.1 requires the dataset; no endpoint, because ITN-10 activities are free-form and never reference an attraction.
itineraries: userId, title <=100, countries[], startDate, visibility, version, days[{_id, order, cityId, notes, activities[{_id, name, description, time, costMinor, currency, images[]}], budgets[{_id, category, amountMinor, currency}], linkedBookings[{_id, bookingType, bookingId, amountMinor, currency}]}], transportCosts[{_id, mode, fromCityId, toCityId, amountMinor, currency, dayId}], sourceItineraryId, sourceAuthorId, isHidden, createdAt, updatedAt.
posts: authorId, title, body, tags[] <=5 of <=30, images[], itineraryId, status (draft|published), likeCount, commentCount, score (likeCount + commentCount), isHidden, createdAt, updatedAt.
comments: postId, authorId, body <=500 non-empty, isHidden, createdAt.
likes: postId, userId.
favourites: userId, targetType (hotel|itinerary), targetId.
reports: reporterId, targetType (post|comment|review|itinerary), targetId, reason, status (open|dismissed|hidden|deleted), resolvedBy, resolvedAt, createdAt.
notifications: userId, type, payload, readAt, emailStatus (pending|sent|failed|skipped), createdAt.
audit_logs: actorId, action, targetType, targetId, metadata, createdAt.
media: ownerType (post|activity|hotel|airline), ownerId, url, mime, sizeBytes, createdAt.
Tag is a bounded array on the post; GET /api/tags and GET /api/tags/:tag/posts by aggregation. Moderator assignment is providerType + providerId on the user rather than a separate collection, because ACC-13 binds exactly one provider. Both deviations are recorded in docs/api-conventions.md and ADR-0002/0003, as section 14 allows.
Indexes, because the evaluation runs the full datasets:
| Collection | Index |
|---|---|
| users | {email} unique, {role, status} |
| sessions | {userId, revokedAt}, TTL {expiresAt} |
| email_verifications | {tokenHash} unique, TTL {expiresAt} |
| password_reset_tokens | {tokenHash} unique, TTL {expiresAt} |
| airlines | {code} unique |
| flights | {airlineId, flightNumber, departureUtc}, {departureAirportId, arrivalAirportId, status, departureUtc}, {status, departureUtc} |
| seats | {flightId, cabinId, seatNo} unique, {bookingId} |
| flight_bookings | {reference} unique, {userId, status, createdAt}, {status, holdExpiresAt} |
| hotels | {cityId, isActive}, {countryCode, isActive} |
| rooms | {hotelId, roomNumber} unique, {hotelId, isActive} |
| room_nights | {roomId, date} unique, {hotelId, date, state}. No TTL, see 8.3 |
| hotel_bookings | {reference} unique, {userId, status, checkIn}, {status, holdExpiresAt}, {hotelId, checkIn} |
| reviews | {bookingId} unique, {hotelId, createdAt} |
| payments | {stripePaymentIntentId} unique, {bookingType, bookingId} |
| refunds | {bookingId}, {stripeRefundId} unique |
| webhook_events | {stripeEventId} unique |
| posts | {status, score, createdAt}, {authorId}, {tags} |
| comments | {postId, createdAt} |
| itineraries | {userId, updatedAt}, {visibility, startDate}, {days._id}, {days.activities._id}, {days.budgets._id}, {transportCosts._id} |
| notifications | {userId, readAt, createdAt} |
| reports | {status, createdAt}, {reporterId, targetType, targetId} unique |
| favourites | {userId, targetType, targetId} unique |
| likes | {postId, userId} unique |
| exchange_rates | {date, base} unique |
| audit_logs | {createdAt} |
| media | {ownerType, ownerId} |
Equality fields before range fields: flight search filters route and status by equality and departureUtc by range, so status precedes departureUtc. The earlier order had the range field first and would have made the status filter a scan inside the index.

## 6. Rules the backend must enforce
Auth and login order (ACC-04, ACC-05): look up the user, check status before verifying the password. Locked returns the lockout message (`403 ACCOUNT_LOCKED`), suspended returns the account-suspended message (`403 ACCOUNT_SUSPENDED`), deactivated returns the generic invalid-credentials error (`401 INVALID_CREDENTIALS`), and none of those verifies the password. Only an active account reaches password verification, which returns the generic invalid-email-or-password error (`401 INVALID_CREDENTIALS`). Documented trade-off: locked and suspended accounts are identifiable by email, which is what ACC-04 and ACC-05 require. Login and GET /api/auth/me return `role`, because ACC-04 lands each user on a role home page.
Password >=8 with >=1 letter and >=1 digit; consent stored; 5 consecutive failures lock 15 minutes, success resets; 30-minute idle; logout clears cookies and revokes the refresh token; admins seeded only; temp password (`mustChangePassword: true`) sets cookies at login and returns `mustChangePassword: true` while the session guard blocks protected routes other than `PATCH /api/auth/change-password`, `POST /api/auth/logout`, and `GET /api/auth/me` with 403 `FORBIDDEN` until changed; a moderator is bound to exactly one provider.
ACC-08 PATCH /api/auth/change-password: current password required and verified, new password meets the same rule, other sessions revoked.
Sessions: access 15 min + refresh 7 days, httpOnly/Secure/SameSite=Lax, sid in the access token. POST /api/auth/refresh rotates the jti and issues a new access cookie; it fails after 30 minutes idle or when revoked. The guard does one indexed read per request; lastActivityAt is written at most once per 60 seconds.
ACC-10: an unauthenticated call to a protected endpoint returns 401 with code AUTH_REQUIRED and the requested path, so the frontend can return the user to the action after login. Liking, commenting, reporting, booking and reviewing all behave this way.
Currency list (page 3, highlighted): the distinct currency codes in Countries.csv are the supported list. GET /api/reference/currencies is derived from the file, preferredCurrency and every budget entry currency must be one of them, and anything else returns 400 INVALID_CURRENCY. The FX request asks for exactly that set; a listed code missing from the response falls back to the last cached rate, and with no cached rate the response marks that conversion unavailable instead of inventing one.
ACC-02: 24h verification link, resend available; booking endpoints return 403 EMAIL_NOT_VERIFIED. Seeded accounts are created verified.
ACC-07: reset token 30 minutes, single use, invalidated by a newer request, response always 200, never reveals whether the email exists; a successful reset revokes all sessions.
ACC-07a: admin reset returns a temp password, sets mustChangePassword, revokes sessions, writes an audit entry.
ACC-13 with FLT-01 and HTL-01: the admin creates the airline or hotel profile, then creates the moderator bound to that provider and returns the temporary password; the admin sets that password and it is validated against the password rule. Returning a generated password when the field is omitted is an extension beyond ACC-13, which requires the admin to set it: take it only once the admin-set path works. The moderator edits the profile and adds flights, cabins, rooms and policies. POST /airlines and POST /hotels are admin-only; PATCH is the owning moderator only.
Provider deactivation: hidden from search, booking returns 409 PROVIDER_DEACTIVATED, existing Confirmed bookings stay valid, open `pending_payment` holds are released, and both the provider's moderator and users with upcoming Confirmed bookings on that provider are notified (`provider_deactivated`). Reactivation reverses the search and booking rules only.
Ownership (ACC-11): 403/404 on another user's bookings, itineraries and drafts; moderators only their provider; admins read-only on all bookings.
ACC-12: deactivation blocked while the user has upcoming Confirmed bookings; a deactivated user cannot log in; posts and public itineraries hidden (excluded from `GET /api/posts` and `GET /api/itineraries/public/search`); comments and reviews show `"Deleted user"` as the author name when `user.status === "deactivated"`.
ACC-16 is a different state: a suspended user cannot log in, but its bookings stay valid and its content stays visible unless GEN-10 hides it. Only deactivation hides posts and public itineraries and turns comments and reviews into "Deleted user". A separate e2e asserts the suspension case.
ACC-17 GET /api/admin/bookings is read-only and returns reference, user, provider, dates, amount and status per row, filterable by type, status and date range.
Flights: local times in, UTC stored; reject identical airports, arrival <= departure, past departure, duplicate flight number per airline per departure date; cabins from the four classes, each once; capacity and price > 0; airports immutable once a booking exists; available never negative; price and policy changes never touch existing bookings; a time change notifies confirmed passengers; cancelling a flight refunds 100% to confirmed bookings, releases holds, notifies; only Scheduled is searchable, editable or bookable (FLT-30).
Flight booking is two calls. POST /api/flight-bookings/hold validates the request, creates the Pending Payment booking with held=true, holdExpiresAt, the segments and heldSeats computed from the request, and takes the counter holds in the same transaction. POST /api/flight-bookings then attaches passengers and extra baggage, fixes the total and returns the booking summary; acceptance and the PaymentIntent are PAY-02 and PAY-01 on P7's endpoints (8.4). Calling it without a live hold returns 409 NO_HOLD. The booking reference is issued at confirmation (FLT-23), not at hold. Confirmation also issues the e-ticket PDF, so one PDF utility serves FLT-23 and ITN-28: P4 owns it and P5 reuses it. FLT-29 returns the flight's bookings plus seats remaining per cabin, and exports the passenger list as CSV with no JSON envelope. Both holds last 10 minutes (FLT-22, HTL-18); expiry, not a failed payment, releases the inventory.
Passengers (FLT-19, FLT-12): adult 12+, child 2-11 (full fare, seat), infant <2 (10% fare, no seat), >=1 adult, infants <= adults, type validated against DOB; name, date of birth and passport/ID required per passenger.
Baggage (FLT-08): the airline sets the price per extra bag and the maximum number of extra bags per passenger; each extra bag may weigh up to the cabin's free baggage allowance, and the fee is added to the booking total.
Round trip (FLT-12): one booking, two segments, one payment, one reference; cancelled as a whole on the outbound tier.
Hotels: room number unique per hotel; availability windows and blocked ranges use `YYYY-MM-DD` with `from` inclusive and `to` exclusive (matching `[checkIn, checkOut)`); availability windows non-overlapping (HTL-04); block/deactivate/delete rejected if it overlaps a Confirmed or unexpired held night; delete only if never reserved (`everReserved` set `true` on first successful hold); deactivated rooms out of search; multi-room all-or-nothing; no partial cancellation; price snapshot per room; guests per room <= maxOccupancy with adults and children aged 0-17, and >=1 adult per reservation.
Hotel search (HTL-11, HTL-12): inputs are city or country, check-in, check-out, guests, rooms (default 1); check-out after check-in and check-in not in the past; results are active hotels with at least that many rooms free for every night of the stay whose combined occupancy covers the guests. Price filter is inclusive on the cheapest qualifying room's nightly price; rating filter is a minimum average and excludes unrated hotels; sort by that price or by rating.
HTL-08 GET /api/hotels/:id/availability returns each room's status for a date range: Available, Booked with the reservation reference, or Blocked. HTL-22 returns the hotel's reservations with guest, dates and status.
Payment order (PAY-02): hold, GET /api/bookings/:type/:id/policies, POST /api/bookings/:type/:id/accept-policies with `{policyVersion}` (server reads `userId` from session and stamps `policyAcceptedAt`), then POST /api/payments. Payment is blocked until acceptance, and the timestamp is stored. A failed payment changes nothing: the user retries until the hold expires, and only expiry releases inventory and cancels the PaymentIntent (PAY-01). `GET /api/flight-bookings/:id` and `GET /api/hotel-bookings/:id` include `cancellation.refundStatus` (`pending | refunded | failed`, looked up from `refunds`) whenever `cancellation.refundId` is present (PAY-03).
Hotel policies: PUT /api/hotels/:id/policies writes checkInTime, checkOutTime and cancellationTiers with unique daysBefore >=0 and refundPercent 0-100.
Reviews (HTL-23): created by POST /api/hotel-bookings/:id/review, edited and deleted by PATCH and DELETE /api/reviews/:id. Completed once check-out passes in the hotel's timeZone; one review per Completed reservation regardless of room count; rating 1-5 required, comment optional and <=1000; average recalculated (excluding hidden or deleted reviews, including when GEN-10 hides or deletes one); one reply per review, body <=500, moderator of that hotel only, hidden with the review; HTL-24 lists reviews newest first, paginated.
Itineraries: title <=100; >=1 seeded country; <=60 days; every day has a city; consecutive same-city days group with count and subtotal (`GET /api/itineraries/:id` and `GET /api/itineraries/public/:id` return computed `cityGroups: [{ groupIndex, cityId, fromDate, toDate, dayCount, dayIds, subtotalByCurrency }]`); dayDate = startDate + index; renumber and recalc on add/delete/reorder; list sorted by updatedAt desc; private by default; public read-only; clone private, attributed, independent.
ITN-14 totals: each category total is the sum of its budget entries, plus activity costs from ITN-10 added to Activities, plus intercity transport from ITN-16 in the grand total. Budget amounts are non-negative. A manual Activities entry is a budget entry like any other; the response labels planned and actual parts separately.
ITN-18: convert to preferredCurrency at read time with the cached daily rate, return the rate date, fall back to the last cached rate; booking prices are never converted (PAY-04).
ITN-21: public search matches keyword against title, country and city, filters by duration min/max days and by country or city, and returns itineraries whose visibility is public, which are not hidden, and whose owner is active. A clone copies every day, activity and budget, is private, credits the author and is independent of the original.
ITN-25: pick a city group (`GET /api/itineraries/:id/hotels` accepts `?groupIndex=...&guests=...&rooms=1`), check-in = `fromDate` (first day of group), check-out = day after `toDate` (last day of group), guest count and rooms from the user, reusing hotel search.
ITN-26: one-way or round-trip from a chosen origin to any airport in the city of day 1; outbound defaults to startDate, return to the last day.
Blog: tags <=5 of <=30; comment non-empty and <=500, chronological; one like per user; drafts invisible to others. BLG-09 searches published posts (excluding posts of `deactivated` users) by keyword in title, tags or author name (`users.name`), returns `author` and `excerpt` per row, and orders by interaction score (likes + comments) descending, newest first as tie-break. That score is stored and updated with every like and comment, because a sum of two fields cannot be indexed. BLG-12's author page shows name, join date, published posts and public itineraries.
GEN-10: admin resolution is dismiss, hide or delete. Dismiss closes the report and keeps the content. Hide sets isHidden, visible only to its author and admins. Delete removes it. Any post, comment, review or itinerary can be hidden or deleted directly.
Cross-cutting: page size fixed at 10 on every list (GEN-05); notifications for confirmation, cancellation, refund, schedule change, account or provider suspension; JPG/PNG <=5 MB by magic bytes, 5 per post/activity/hotel, 1 logo per airline, served by URL; audit of suspensions, deletions, provider deactivation, moderator creation, admin password reset, report decisions; hidden content visible only to author and admins; lifecycle only Pending Payment > Confirmed > Completed, Pending Payment > Expired, Confirmed > Cancelled.
Grouping: `GET /api/flight-bookings` and `GET /api/hotel-bookings` support an optional `?group=upcoming|past|cancelled` query filter and include `group: "upcoming" | "past" | "cancelled"` on each returned booking. `upcoming` is `confirmed` or `pending_payment` with a future departure/check-out date; `past` is `completed`, `expired`, or any non-cancelled booking whose departure/check-out date has passed (so a 1-minute scheduler lag never hides a booking); `cancelled` is `cancelled`.
Completed trigger: a hotel booking completes once check-out has passed in the hotel's zone (HTL-23); a flight booking completes once departure has passed, which no requirement fixes and ADR-0007 records.
FLT-15: price min > max returns 400.
GEN-06: one timezone utility (P1), used by P3 for responses and P4/P6 for local-date to UTC-range search.

## 7. Contracts
Money in integer minor units, platform currency only, server computes every total from snapshots, client sends ids. Minor units use the per-currency exponent (JPY is 0, not 2): one table, and no fixed x100 anywhere. `payments` and `refunds` also store the currency they were charged and refunded in, because PAY-01 names it; the booking total itself stays in the platform currency (PAY-04).
Dates: every stored instant is UTC. Flight search takes a date and interprets it in the departure airport's IANA zone; hotel search and stay dates are calendar dates in the hotel's zone; itinerary days are calendar dates with no zone. A response that shows a time also returns its zone.
Lists: ?page=N returns { data, meta: { page, limit: 10, total, totalPages } }; empty results return data [] with meta.
Errors: one filter -> { statusCode, message, error, details[], timestamp, path }. Canonical codes: AUTH_REQUIRED, INVALID_CREDENTIALS, ACCOUNT_SUSPENDED, ACCOUNT_LOCKED, EMAIL_NOT_VERIFIED, FORBIDDEN, NOT_FOUND, VALIDATION_FAILED, DUPLICATE, INVALID_CURRENCY, INSUFFICIENT_SEATS, FLIGHT_NOT_BOOKABLE, FLIGHT_DEPARTING, NO_HOLD, ROOM_UNAVAILABLE, PROVIDER_DEACTIVATED, HOLD_EXPIRED, POLICY_NOT_ACCEPTED, VERSION_CONFLICT, UPLOAD_REJECTED, ACCOUNT_HAS_ACTIVE_BOOKINGS, CAPACITY_BELOW_BOOKED, REVIEW_NOT_ELIGIBLE.
Auth matrix: public GETs are hotel and flight search, hotel and flight detail, hotel reviews, published posts, public itineraries, tags, authors, reference lists and airports. Everything else requires a session. Admin-only: /api/admin/*. Moderator-only: writes to their own airline or hotel and its subresources. Owner-only: bookings, itineraries, drafts, favourites, notifications, and GET /api/users/me (ACC-11), which sits beside GET /api/auth/me.
The Stripe webhook is public and outside the session guard: it is authenticated only by the signature over the raw body. Three routes return files instead of JSON: the e-ticket PDF, the itinerary PDF and the passenger CSV.
Session-free routes: POST /api/auth/register and POST /api/auth/login require no session and set cookies on success; POST /api/auth/forgot-password, POST /api/auth/reset-password (which revokes all sessions), GET /api/auth/verify-email (which marks the email verified), and bonus POST /api/auth/resend-verification require no session and set no cookies.
docs/api-conventions.md is the companion to this section; where the two differ, this section wins and the difference is a bug.
This section is the shared contract for every developer; deviating from it is a bug. A PR that changes an endpoint shape, an error code or the envelope does not merge until Sayed (or Mohannad from P5 on Sayed's own PRs) has said so in that PR.
Payments are idempotent per booking: one PaymentIntent per booking, and POST /api/payments/:id/retry reuses it rather than creating a second.
Destructive calls: the cancel routes (`POST /api/flight-bookings/:id/cancel`, `POST /api/hotel-bookings/:id/cancel`, and `POST /api/flights/:id/cancel`) take `{confirm:false}` to preview without changing anything and `{confirm:true}` to perform the cancellation (FLT-26, HTL-21, FLT-06, GEN-03); `DELETE` routes rely on frontend confirmation before calling (`GEN-03`).
Swagger: tag per module, cookie auth scheme, examples, requirement ID in every summary, demo accounts in the README, same-origin at /api/docs.
Public reads: hotels, flights, posts and public itineraries work unauthenticated and set no cookie.
Env: MONGODB_URI, MONGODB_DB, PORT, NODE_ENV, APP_BASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET, PLATFORM_CURRENCY, FX_API_KEY, FX_API_BASE, MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASS, MAIL_FROM, EMAIL_VERIFICATION_REQUIRED, ENABLE_SCHEDULER, ENABLE_PAYMENT_RECONCILE, UPLOAD_DIR, MAX_UPLOAD_MB, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, CORS_ORIGIN.

## 8. Concurrency and consistency
8.0 The rule
Every inventory mutation runs inside one MongoDB session with withTransaction: hold, confirm, expire, cancel, change settle. A guard that returns null aborts the transaction, so nothing persists. withTransaction retries TransientTransactionError, which is what a 20-way contention test on one flight document produces. Inventory repositories take the session as a required argument, so a write cannot silently run outside the transaction.
8.1 Seat counters (FLT-22)
The guard belongs in the query: arrayFilters only selects elements, so a failed condition still matches the document and returns it unchanged, which reads as success.
findOneAndUpdate(
  { _id: flightId, status: "scheduled", departureUtc: { $gt: now },
    cabins: { $elemMatch: { _id: cabinId, available: { $gte: n } } } },
  { $inc: { "cabins.$.available": -n, "cabins.$.held": n } },
  { new: true, session })
departureUtc > now is in the filter because the Departed cron lags up to a minute. A null result is disambiguated by one follow-up read: not found or wrong status -> 409 FLIGHT_NOT_BOOKABLE; departing within the minute -> 409 FLIGHT_DEPARTING; otherwise 409 INSUFFICIENT_SEATS.
Counter table, the only allowed transitions:
| Transition | Change |
|---|---|
| hold | available -n, held +n |
| confirm | held -n |
| expire | available +n, held -n |
| cancel Confirmed | available +n |
| capacity edit | capacity +delta, available +delta, rejected if available would go negative |
| change settle | target held -n, old available +n |
No path may decrement held on a Confirmed booking. A failed payment is not an expiry: the hold stays live until its own timeout, because PAY-01 lets the user retry.
8.1b Hold, one-way and round trip
One transaction: insert the Pending Payment booking with held=true, holdExpiresAt, the segments and heldSeats computed from the request; then take each segment's hold with 8.1 inside the same session. Round trip takes both, so a failure on the second aborts the first. Nothing is written unless every counter update succeeds, which removes both the leak and the oversell that a compensating flow leaves in the crash window. POST /api/flight-bookings later completes that booking and is not transactional with the hold; it is a second request against a booking that already exists.
8.2 Seat selection (FLT-28)
GET /api/flights/:id/seats generates the map from capacity. seats stores only assigned seats, unique on {flightId, cabinId, seatNo}, deleted on release (along with clearing `passengers[].seatNo`), assigned only to a passenger index that already holds a seat (and updates `passengers[i].seatNo`). A duplicate key returns 409.
8.3 Hotel rooms (HTL-18, HTL-06)
One transaction: insert the Pending Payment hotel booking, delete expired held rows for the target keys, then insertMany the new held rows with that bookingId. A duplicate key aborts the transaction, so no partial hold and no orphan booking persist.
Confirm is part of the same transaction as the booking update: every room_night of that booking becomes state booked and loses expiresAt, and confirm asserts the updated count equals the number of nights the booking covers before it commits. room_nights carries no TTL index: a TTL deletes a held row at its expiry, slightly before the sweep marks the booking Expired, and a late webhook would then confirm a stay whose inventory has already been deleted. The sweep deletes expired held rows itself. Cancelling a Confirmed reservation deletes that booking's room_nights rows in the same transaction as the status change, so the rooms return to search; releasing an expired hold deletes only its held rows. No other path deletes a booked row.
Availability for a date range is answered from room_nights: read every row for the hotel in the range, treating a row as occupying its room when state is booked, or when state is held and expiresAt is still in the future, so the 30-second sweep lag cannot offer a room whose hold has lapsed; then collect the occupied roomIds, then keep rooms whose availability windows cover the stay, that are active and unblocked, and whose combined occupancy covers the guests. A room free on three of four nights is not free.
8.4 Money, transitions and late payment
Every transition is conditional and transactional: updateOne({ _id, status: "Pending Payment" }, { $set: { status: "Confirmed" } }) with the counter updates in the same session. Zero modifiedCount means the state moved: Expired means the seats went back, so refund automatically, record the event and notify. The webhook is idempotent on event.id.
The webhook route must receive the raw body: signature verification hashes the exact bytes Stripe sent, so a JSON body parser in front of it makes every event fail. NestJS needs the raw body enabled for that route and the signature checked before any other work.
POST /api/payments/:id/retry reuses the same intent. POST /api/payments/:id/reconcile retrieves the PaymentIntent from Stripe when the CLI is not running; it is enabled only when ENABLE_PAYMENT_RECONCILE is true and the caller owns the booking or is an admin, because sk_test_ is always true in test mode and would leave the gate permanently open. When the sweep expires a hold it cancels that booking's PaymentIntent before releasing inventory.
8.5 Change flight (FLT-27)
Only Confirmed, same route, same cabin class.
1. Transaction: take the target holds (available -n, held +n per segment) and write changePending with one target per segment and its own expiresAt. If the fare difference is zero (`deltaMinor === 0`), settle immediately inside the transaction without a PaymentIntent or Refund.
2. Create a PaymentIntent for a positive delta (`changePending.paymentId`) or a Refund for a negative one (`changePending.refundId`).
3. On the webhook, one transaction: target held -n (those seats become booked), old available +n (they leave booked), swap the segment, append changeHistory, clear changePending.
4. Expiry or failure: one transaction releasing the target hold (available +n, held -n) and clearing changePending. The original booking is untouched throughout.
Both segments move or none. The booking keeps its original cancellation tiers.
8.6 Sessions
The guard loads the session by sid on every request, rejects revoked or idle sessions, and writes lastActivityAt at most once per 60 seconds. Suspension is updateMany({userId}, {$set:{revokedAt}}), so the access token dies with the session. POST /api/auth/refresh checks idle time, rotates the jti and issues a new access cookie.
8.7 Background jobs
ENABLE_SCHEDULER is true on one machine only. Each job takes a lease: findOneAndUpdate({ _id: job, $or: [{ leaseUntil: { $lt: now } }, { owner: machine }] }, { $set: { leaseUntil: now + 45s, owner: machine } }, { upsert: true }); a duplicate-key error (11000) means another machine holds it and is caught as not acquired; the lease is released at the end of the job. Jobs: hold sweep 30s, changePending expiry 30s, Scheduled > Departed 1 min, Confirmed > Completed 1 min, FX daily, mail retry 5 min, counter reconciliation daily.
The sweep runs one transaction per expired booking, using heldSeats to release exactly what was taken, and skips bookings with held=false.
8.8 Uploads
Seed images are committed under backend/seed/images and served from /uploads/seed. User uploads land in UPLOAD_DIR on the uploading machine, so the demo runs there. Type is validated by magic bytes (JPEG FFD8FF, PNG 89504E47).
8.9 Route order (five route families)
Register every literal segment before its parameterised sibling: days/reorder before days/:dayId, flights/search before flights/:id, hotels/search before hotels/:id, posts/mine before posts/:id, and itineraries/public/search plus itineraries/public/:id before itineraries/:id. NestJS matches in declaration order, and a :id route declared first feeds the literal to ParseObjectIdPipe. Child updates use positional operators on embedded _ids, which needs the multikey indexes above. Reorder is guarded by version (409 on mismatch).

## 9. Testing

The gate command and its nine specs are 4.1; the lists below are the full suite, and a spec that is not in 4.1 does not gate Wednesday.

Added 17/11: a suspended user cannot log in while its content stays visible and its bookings stay valid; a failed payment leaves the hold alive with its seats still held; an expired hold cancels its PaymentIntent and releases exactly what it took; availability never offers a room whose hold has lapsed; a JPY budget entry converts without the x100 error; the e-ticket route returns a PDF and the passenger export returns CSV; {confirm:false} returns a refund preview and changes nothing; /flights/search, /hotels/search, /posts/mine and /itineraries/public/search resolve before their :id siblings.

Mandatory e2e: 5 failed logins lock; the lockout body comes back without a password check; change-password rejects a wrong current password and revokes other sessions; suspension kills the session mid-flight; temp password forces change; admin reset revokes sessions; refresh rotates and rejects after 30 minutes idle; a protected call without a cookie returns AUTH_REQUIRED; 21 parallel holds on 5 seats yields 5 and the counter invariant still holds; a forced abort between the booking insert and the counter update leaves nothing behind; hold expiry frees exactly the seats that were held; confirm, expire and cancel each leave available = capacity - booked - held; a round trip whose second hold fails leaves the first untouched; POST /api/flight-bookings without a live hold returns NO_HOLD; a hold still open after 10 minutes cannot be completed; 2 parallel hotel bookings on one room-night yields 1; a hotel hold that fails inserts no booking; a Confirmed stay's room_nights survive past the original hold expiry; a room free on only part of the stay is not offered; payment before policy acceptance is rejected; the webhook rejects a wrong signature and accepts a replayed event once; late payment refunded; refund per tier (0, partial, 100); deactivated provider hidden and unbookable while its Confirmed bookings stay valid; deactivated user's posts hidden and comments shown as Deleted user; report dismiss keeps content, hide limits it to author and admin, delete removes it; HTL-08 shows Available, Booked with reference and Blocked; a flight departing within the minute is refused; hotel search applies the price filter on the cheapest qualifying room and excludes unrated hotels when a rating filter is set; reorder recalculates dates, numbering and budget; clone independent and attributed; private itinerary 403; hidden content visibility; page size 10 including reference lists; an unknown currency code returns 400 and a listed one converts; airport responses carry the IANA zone from the CSV and flight creation rejects an unknown airport; FX outage falls back to cache and a stale cache refreshes on demand; min > max price returns 400.
Bonus e2e: unverified cannot book, verified can; reset link single-use and superseded; mail failure does not fail the request; two passengers cannot take one seat; change flight charges a higher fare and refunds a lower one, releasing old seats only after settlement; change to a full cabin leaves the booking untouched; reply only by the owning moderator; link-booking feeds the budget; PDF for a 60-day itinerary; analytics matches seeded payments; favourites per user.
Unit: tier resolution, totals with the infant 10%, city groups, budget conversion, seat map generation.

## 10. Definition of done, Git, AI log
Per endpoint: DTO validation, role guard, ownership check, service logic, Swagger decorators with an example, seeded data, requirement ID in the issue, commit and PR, e2e where critical. Section 2 requires the ID in GitHub issues, pull requests, commit messages and API documentation.
Branches: feature/<REQ-ID>-<description>, fix/<REQ-ID>-<description>, refactor/<description>, docs/<description>, always from the latest develop. Commits in Conventional Commit style.
PRs: meaningful title, requirement IDs, related changes only, no secrets, reviewed by Sayed before merge (Mohannad from P5 reviews Sayed's own PRs), comments resolved first. Feature branches are rebased onto develop before merge. develop to main at release is a merge commit (or fast-forward when main has not moved), never a rebase, or the two long-lived branches diverge. Only Sayed performs it and verifies that conflict resolution did not delete another member's work. Every member commits on each of the four build days, and the history must show work on both 18/11 and 19/11, because the brief grades Git history as evidence of individual contribution.
Language: GLOSSARY.md fixes the terms the team would otherwise use differently, now including supported versus platform currency, suspension versus deactivation, availability window versus blocked range, and the cancellation-tier selection rule. Booking is the generic record; a flight booking and a hotel booking are its two kinds, and the workbook's "reservation" means hotel booking. Hold is a temporary claim on inventory with an expiry, not a booking. Segment is one flight leg of a flight booking. Provider is an airline or a hotel. Moderator is a user bound to exactly one provider. Passenger is on a flight, guest is in a room. Inventory is seats and room-nights.
Decisions: docs/adr holds seven one-page records, because each is hard to reverse, surprising without context and a real trade-off: 0001 transactional inventory over compensation, 0002 tags as a bounded array, 0003 moderator bound by provider fields, 0004 integer minor units and one platform currency, 0005 one session read per request with a throttled write, 0006 two httpOnly cookies per ACC-19, 0007 the flight-completion trigger the requirements leave open. Section 14 says students must justify architectural decisions in the discussion; these are that justification.
AI (section 11): AI_PROMPTS.txt uses the 11.1 format (Date, Student, Related Requirement, Prompt, How the output was used), appended as you go, merge=union in .gitattributes. Never paste secrets, tokens or credentials into an AI tool (11.2d). AI output is reviewed before it is merged (11.2c), and every member must be able to explain their own code in the discussion (11.2b).
Release checklist (section 13.1, plus one team addition): NestJS backend complete; Atlas integration; REST API documented in Swagger; README with setup; AI_PROMPTS.txt updated; Git history showing every member's contributions; and openapi.json in docs/api, which the brief does not ask for but makes the contract portable (section 14).

## 11. Risks and cut order
1. Gate A missed at 22:00 on 17/11 blocks every owner, and Gate B missed at 18:00 on 18/11 blocks the release. P3 and P5 ship schemas plus provider creation first; P1 ships the primitives with auth.
2. Concurrency (FLT-22, HTL-18, HTL-06, FLT-28, FLT-27) is High and explicitly evaluated. Transactions, database guards, race tests and the counter invariant.
3. Payments sit behind both verticals. P7 codes the payment endpoints against the booking schemas that land at Gate A, and finishes the blog after Gate B.
4. 145 endpoints in four days from a standing start. One agreed contract, pre-registered modules, daily merges, and the cut order below.
5. Stripe CLI on localhost, one member only, plus the flag-and-owner-gated reconcile path and the raw-body requirement.
6. Swagger is the grading medium (section 13.1). Document in the same PR, audit 19/11.
7. Eight backends, one Atlas database, M0 throughput. ENABLE_SCHEDULER, leases, idempotent seed, no destructive scripts.
8. FLT-27 touches inventory, payments and cancellation at once. It ships only if 8.5 is implemented in that order and the race tests pass.
9. ACC-02 can break the live demo. Seeded accounts verified, flag configurable, rehearsal on 19/11.
10. Bonuses are a planned risk. Gates A and B are the only defence, and bonus work stops 19/11 12:00.
11. The eleven highlighted locations are the newest requirements. The highlight sits on the requirement-ID cell, not on the prose, so section 1.1's mapping is what a team working from an older copy must read.
12. Cloud deployment readiness (§7.3) is implemented for M1: `GET /api/health`, Render Blueprint (`render.yaml`), and automatic `media_blobs` database mirroring/fallback in `MediaService.store` + `app.setup.ts` when disk storage is ephemeral, while section 12 confirms cloud hosting is optional for scoring.
13. Eight people writing eight vocabularies is the quiet failure mode: same concept, two names, two implementations. GLOSSARY.md and the nine ADRs cost two hours on 17/11 and prevent it.
14. The requirements Markdown was lossy and is now patched. The conversion dropped FLT-23's PDF e-ticket, PAY-01's stored currency, ACC-13's admin-set password, FLT-29's seats remaining and ACC-04's role; all five are restored inline in docs/requirements/Project Description Markdown/Project_Description.md and marked *from the workbook*. Do not remove those annotations, and do not implement from the file where it is thinner than Requirements.xlsx.
Cut order is 4.2's ladder: GEN-14..17, then HTL-23/24, then ITN-25/26, then Blog. Never cut holds, tier refunds, ownership, webhook verification or seed. Bonus runs in 0.1 item 8's order, and only for owners whose mandatory work is merged and green.

## 12. GEN-14 to GEN-17
Interface requirements: information architecture, intuitive interface, feedback states, visual consistency. Milestone 1 has no frontend. Owner P5, M1 artifact: docs/api-conventions.md plus the curated Swagger. Full delivery is M2. Ask the TA in writing whether they are graded in M1; they are 8 points at Medium.

## 13. Demo script (rehearse 19/11)
seed (relative dates: the seeded hotel has a past Completed stay and its own moderator, credentials in the README; two flights on the same route and cabin for the change demo; one full cabin for the negative test; seeded payments for the analytics demo) > admin login > admin creates an airline and a hotel profile (FLT-01, HTL-01) > admin creates one moderator per provider, temp password returned (ACC-13) > moderator logs in, must change password, edits the profile, adds cabins, flights, rooms, windows and policies > guest flight search one-way, round-trip, price filter, sort > register, verify from the outbox, show the confirmation email there > forgot password, reset from the outbox, old sessions dead (ACC-07) > hold seats, assign a seat > hotel search with the price and rating filters and available rooms > multi-room booking > GET policies, accept > PaymentIntent, confirm with pm_card_visa > webhook confirms, e-ticket downloads > change flight and show the delta > my bookings grouped > cancel with tier refund > review the seeded past stay from its booking > itinerary days, reorder, groups, budgets, link a booking, ITN-25/26, FX summary, PDF > make it public and clone > favourite a hotel and an itinerary > post, comment, like, attach itinerary, report > the seeded hotel's moderator replies to the review > admin dismisses one report and hides another item, analytics, audit log > deactivate a provider, it disappears from search, its Confirmed booking still opens > suspend a user, the session dies.

## 14. Milestone 2 handoff
M2 deadline is 11/12/2026. Export openapi.json into docs/api on 19/11. Cookie auth means credentials include plus a CORS origin allowlist, so set CORS_ORIGIN now. Keep envelopes stable. The frontend inherits GEN-14 to GEN-17 and the UI halves of ACC-10, GEN-02, GEN-03, GEN-04 and FLT-23, and section 9's rendering table constrains what the backend must keep cacheable: public GETs stay unauthenticated and cookie-free. Carry forward three decisions the frontend depends on: per-currency minor-unit exponents (JPY), the completed trigger, and the fact that payments and refunds store their own currency while bookings do not.