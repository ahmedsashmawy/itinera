# ADR-0001: Transactional inventory over compensating writes

- **Status:** Accepted
- **Date:** 17/11/2026
- **Owners:** P5 (decision), P1 (TransactionRunner), P3 and P6 (inventory), P7 (payments)
- **Requirements:** FLT-22, FLT-27, HTL-06, HTL-18

## Context

Seats and room-nights are counters and rows that several requests change at once. The requirements make the race explicit: FLT-22 asks for an atomic seat reservation under contention, HTL-18 asks for all selected rooms to be held together or not at all, and FLT-27 swaps seats on every segment or none. The evaluation includes a 21-way hold on five seats.

A compensating flow (write, then undo on failure) leaves a crash window: the process dies between the write and the undo, and either inventory leaks or a booking exists with no inventory behind it. That window is exactly what the race tests probe.

MongoDB Atlas M0 is a three-node replica set, so multi-document transactions are available and the team already depends on Atlas.

## Decision

Every inventory mutation runs inside one MongoDB session with `withTransaction`:

- flight hold, confirm, expire, cancel, capacity edit and change settlement (FLT-22, FLT-27);
- hotel hold, confirm, expire, cancel and release (HTL-06, HTL-18);
- the conditional status transition that accompanies each one.

Repository methods take the session as a **required** first argument. An optional session is how a write silently escapes the transaction and still looks successful.

The guard lives in the update filter, not in application code: `findOneAndUpdate` with `available >= n` in the query and `$inc` in the update. A guard that fails returns `null`, and the caller aborts the transaction. `withTransaction` retries `TransientTransactionError`, which is what contention on one flight document produces.

`room_nights` carries no TTL index: a TTL can delete a held row slightly before the sweep marks the booking Expired, and a late webhook would then confirm a stay whose inventory is gone. The sweep deletes held rows itself, and confirm asserts the updated row count.

## Consequences

- No partial hold and no orphan booking can persist; a failed guard leaves nothing behind.
- Every inventory path needs a session; tests must force an abort between the booking insert and the counter update.
- The design depends on a replica set. A standalone MongoDB is not a supported target.
- Reads use the same rule as writes: a held row whose `expiresAt` has passed is no longer occupied, so a 30-second sweep lag cannot offer inventory that is already gone.

## Alternatives rejected

- **Compensation / Saga.** Smaller transactions, but the crash window is the requirement's failure mode.
- **Optimistic version field and retry.** Solves concurrent updates to one document; does not make a multi-room hold atomic across documents.
- **Redis or Lua for counters.** Adds a second source of truth and a reconciliation problem; MongoDB already gives the atomicity.

## References

- `docs/PLAN.md` sections 8.0–8.5, 5 (indexes), 6 (rules)
- `docs/design/modules.md`
- `docs/api-conventions.md` section 6
