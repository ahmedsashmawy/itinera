# ADR-0004: Integer minor units and one platform currency

- **Status:** Accepted
- **Date:** 17/11/2026
- **Owners:** P1 (money helpers), P4 and P6 (booking totals), P7 (payments and refunds), P8 (itinerary budgets)
- **Requirements:** PAY-01, PAY-04, ITN-14, ITN-18

## Context

Two requirements pull in different directions. PAY-04 makes one platform currency the currency of flight and hotel prices, payments and refunds. PAY-01 says the Stripe payment id, amount, currency and status are stored, so the payment record names its own currency. Itinerary budgets and transport costs keep the currency the user chose, drawn from the supported list in `Countries.csv`, and ITN-18 converts them for display with a daily rate.

Money also has a per-currency exponent: JPY has no minor unit, so a fixed `×100` turns ¥1000 into ¥100000. Floating point makes every total a rounding argument.

## Decision

- Every amount is an integer in minor units. No floats anywhere, including aggregates and tests.
- One exponent table keyed by currency (`JPY: 0`, most others `2`); formatting and parsing use it.
- Flight and hotel prices, booking totals, payments and refunds are in `PLATFORM_CURRENCY` (PAY-04).
- `payments` and `refunds` also store the currency they were charged and refunded in, because PAY-01 names it. The booking itself has no currency field.
- Itinerary budgets, activities and transport costs store their own currency and are converted at read time (ITN-18); booking prices are never converted.
- The server computes every total from snapshots; the client sends ids and counts, never amounts.

## Consequences

- No `×100` literal appears in the codebase; one helper owns the exponent.
- A currency change on a booking is a new payment, not an edit; refunds keep the original currency.
- The itinerary summary is a read-time projection; a stale FX rate shows its rate date instead of silently inventing a number.
- Swagger examples must use minor units, or the demo looks off by two decimal places.

## Alternatives rejected

- **Floating point.** Rejected: totals and refund tiers stop being exact.
- **Decimal128.** Exact and supported by MongoDB, but every driver path and arithmetic operator has to be taught it; integer minor units are simpler and universal.
- **Store major units.** Reintroduces rounding at every write and a different bug for JPY.
- **One currency everywhere, including budgets.** Contradicts ITN-18 and the user's preferred currency.

## References

- `docs/PLAN.md` section 7 (money and dates), section 5 (payments, refunds, itineraries)
- `docs/api-conventions.md` section 2 (money)
