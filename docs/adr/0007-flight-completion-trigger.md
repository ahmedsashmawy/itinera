# ADR-0007: Flight completion on departure

- **Status:** Accepted
- **Date:** 17/11/2026
- **Owners:** P4 (flight bookings), P1 (scheduler)
- **Requirements:** GEN-11, FLT-23

## Context

GEN-11 fixes the lifecycle: Pending Payment → Confirmed → Completed, with Pending Payment → Expired and Confirmed → Cancelled as the only other transitions. For hotel bookings the workbook defines the trigger: a stay completes once check-out has passed in the hotel's time zone (HTL-23), which is also the review-eligibility rule. No requirement defines when a flight booking completes.

Leaving the transition undefined means either nothing ever reaches Completed, or every developer invents a different trigger.

## Decision

A Confirmed flight booking becomes Completed when its departure time (`departureUtc` of the first segment) has passed. A scheduled job runs every minute and applies the transition to confirmed bookings whose departure is in the past. The rule is documented here and in `docs/PLAN.md` section 6.

Cancellation and refund rules do not depend on Completed; they depend on Confirmed and on the cancellation tiers. The completion job therefore changes only the status and `updatedAt`.

## Consequences

- Completed appears within a minute of departure, deterministically and without an admin action.
- "Past" in the bookings grouping includes Completed and Expired; "Upcoming" includes Confirmed and Pending Payment with a future date.
- A flight delayed after departure does not reopen the booking; the status is a lifecycle fact, not a live flight status.
- Tests use relative dates (a seeded flight in the past) rather than waiting for a clock.

## Alternatives rejected

- **Complete on arrival.** Later and coupled to a second timestamp; no requirement asks for it, and a cancelled leg would never complete.
- **Manual admin completion.** The demo and the evaluation would need an extra step, and nothing schedules it.
- **Never complete.** Breaks GEN-11 and makes the Past list wrong.

## References

- `docs/PLAN.md` section 6 (completed trigger), section 8.7 (background jobs)
- `docs/api-conventions.md` section 9 (statuses / lifecycle)
