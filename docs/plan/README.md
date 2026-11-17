# Milestone 1 - per-member plans

Eight files, one per lane, derived from `docs/PLAN.md`, `docs/requirements/Requirements.xlsx` and `docs/api/endpoints.csv`. Nothing here is new scope: the split is the plan's existing ownership table, with names attached.

## Who owns what

| Lane        | Member      | Scope                                                                    | Mand.   | Bonus  | Points  | Routes        |
| ----------- | ----------- | ------------------------------------------------------------------------ | ------- | ------ | ------- | ------------- |
| [P1](P1.md) | Mohannad    | Platform, auth, users, reference data and the six shared primitives      | 17      | 2      | 30      | 17            |
| [P2](P2.md) | Ghamry      | Admin, moderation, notifications, reports, mail and media                | 12      | 2      | 21      | 20 + 2 shared |
| [P3](P3.md) | Deema       | Airline catalog, airports, flights, cabins, policies and moderator views | 12      | 1      | 21      | 16            |
| [P4](P4.md) | Ali         | Flight search, the flight booking vertical and the PDF renderer          | 9       | 1      | 22      | 8             |
| [P5](P5.md) | Sayed       | Team leader, hotels catalog, rooms, policies and the release             | 13      | 2      | 25      | 14            |
| [P6](P6.md) | Fares       | Hotel search, the hotel booking vertical, room inventory and reviews     | 11      | 1      | 23      | 12            |
| [P7](P7.md) | Abd El Hady | Payments, refunds and the blog                                           | 15      | 1      | 21      | 24 + 1 shared |
| [P8](P8.md) | Tala        | Itineraries, budgeting, FX conversion and public cloning                 | 15      | 1      | 27      | 28 + 1 shared |
|             |             | **Total**                                                                | **104** | **11** | **190** | **139 + 2**   |

Sayed is P5, the leader: repo, Atlas, PR review, Gate B run and release. The lane contents are read from `PLAN.md` 2; only the names are a proposal, since the lane-to-person mapping was never recorded anywhere - confirm it with the team before the issues are opened. Swapping two members is one line per file: the files are keyed by lane, and lanes are what `PLAN.md`, `endpoints.csv` and the issue set already use.

## What was verified when these files were written

- Workbook: 104 mandatory rows, 169 points; 11 bonus rows, 21 points. 190 total.
- Ownership partition: every mandatory and bonus ID appears in exactly one lane, none unowned, none duplicated.
- Per-lane points reproduce `PLAN.md` 2 exactly (30, 21, 21, 22, 25, 23, 21, 27).
- `endpoints.csv`: 141 rows, 141 unique method+path; 139 have a single owner and 2 are joint (P2+P7, P2+P8).
- Every route's primary requirement belongs to that route's owner; no route cites another lane's ID as its primary.
- 17 mandatory IDs have no route at all and are carried as e2e checklists instead, exactly as `PLAN.md` 3 lists them.

## Shared rules (the same in all eight files)

| Question             | Answer                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| Milestone 1 deadline | Friday 20/11/2026, backend only                                                                    |
| Gate A               | 17/11 22:00 - repo, Atlas, contracts, seed, auth core, primitives, schemas                         |
| Gate B               | 18/11 18:00 - `npm run e2e:vertical` exits 0 on `develop`, summary in the issue                    |
| Mandatory cut-off    | 19/11 12:00, then the 4.2 ladder                                                                   |
| Bonus cut-off / RC   | 19/11 18:00 / 19/11 22:00                                                                          |
| Submission           | 20/11, fixes only                                                                                  |
| Contract             | `PLAN.md` section 7, copied verbatim into every prompt; `docs/api-conventions.md` is its companion |
| Routes               | `docs/api/endpoints.csv`, 141 rows, one owner each                                                 |
| Review               | Every PR by Sayed before merge; `main` and `develop` protected                                     |
| Release              | `develop -> main` as a merge commit, never a rebase                                                |
| AI                   | One `AI_PROMPTS.txt` entry per AI-assisted change, 11.1 format, no secrets                         |

## Cross-lane critical path

| Edge                                         | Why it is on the path                                            |
| -------------------------------------------- | ---------------------------------------------------------------- |
| P1 -> everyone                               | primitives merged 17/11 18:00, before anyone writes a local copy |
| P3 `POST /airlines`, P5 `POST /hotels` -> P2 | ACC-13 cannot bind a moderator to a provider that does not exist |
| P3 flights/cabins -> P4                      | search and the hold read them                                    |
| P4/P6 booking shapes -> P7                   | PAY-01 codes against them on 17/11                               |
| P7 payment + webhook -> P4/P6                | a booking is Confirmed by the webhook, not by the endpoint       |
| P7 refund helper -> P4                       | FLT-26 and FLT-27 settle through it                              |
| P6 hotel search -> P8                        | ITN-25 is a caller, not an implementation                        |
| P4 flight search + PDF -> P8                 | ITN-26 and ITN-28                                                |
| P1 FX cache -> P8                            | ITN-18 consumes the cache; it must not build a second            |
| P2 media service -> P3, P5, P7, P8           | four lanes call it for images and logos                          |

## The cut ladder (applies at 19/11 12:00, in order)

1. GEN-14..17 - P5 - 4 IDs, 8 points, no M1 code
2. HTL-23/24 - P6 - 2 IDs, 3 points
3. ITN-25/26 - P8 - 2 IDs, 4 points
4. Blog - P7 - 11 IDs, 13 points, 9 Low

Nobody drops a lane: the ladder removes scope, not people. Never cut holds, tier refunds, ownership, webhook verification or the seed.

## Bonus order (gated per owner, only after that owner's mandatory work is merged and green)

| #   | ID       | Lane |
| --- | -------- | ---- |
| 1   | BLG-13   | P7   |
| 2   | HTL-26   | P6   |
| 3   | BON-02   | P5   |
| 4   | ITN-28   | P5   |
| 5   | BON-01   | P2   |
| 6   | ACC-07   | P1   |
| 7   | ACC-02   | P1   |
| 8   | GEN-01-B | P2   |
| 9   | ITN-27   | P8   |
| 10  | FLT-27   | P4   |
| 11  | FLT-28   | P3   |

A bonus that blocks a mandatory merge is abandoned that day.
