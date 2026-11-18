# ADR-0003: A moderator is bound to one provider by user fields

- **Status:** Accepted
- **Date:** 17/11/2026
- **Owners:** P2 (admin), P3 and P5 (provider controllers), P1 (guards)
- **Requirements:** ACC-13, ACC-15, GEN-08

## Context

ACC-13 creates a hotel or airline moderator linked to exactly one hotel or airline. ACC-15 suspends accounts and deactivates providers. GEN-08 puts hotel images and the airline logo in the provider controllers, although P2 owns the media service.

The model has to answer one question on every moderator request: may this user write to this provider? It must also allow an admin to reassign a moderator without deleting the account.

## Decision

The binding lives on the user:

- `role: "moderator"`;
- `providerType: "airline" | "hotel"`;
- `providerId`.

A moderator has exactly one pair, enforced when the admin creates or reassigns the account. The guard reads the pair and compares it with the target provider. There is no membership collection and no array of providers.

Provider subresources (hotel images, airline logo) keep their routes in the provider controller; they call P2's `MediaService` for validation, storage and URL, and own no upload rules of their own.

## Consequences

- One indexed user read answers the authorisation question; no join.
- A moderator cannot serve two providers. That is ACC-13's rule, not a limitation discovered later.
- Reassignment is one admin update and takes effect on the next request; outstanding sessions keep their role but the guard reads the current user row.
- The provider id is stored as the provider's `_id`, so deleting a provider requires deactivating it first, never orphaning the moderator.

## Alternatives rejected

- **`moderator_providers` join collection.** Supports many providers per moderator, which contradicts ACC-13, and adds a join to every guarded write.
- **Separate airline_moderator and hotel_moderator collections.** Duplicates the account, session and audit paths.
- **Role names per provider (`airline_moderator`, `hotel_moderator`).** Two vocabularies for one concept, exactly what `GLOSSARY.md` exists to prevent.

## References

- `docs/PLAN.md` sections 2 (the GEN-01/07/08 split), 5 (users), 6 (ACC-13)
- `docs/api-conventions.md` section 7 (auth matrix)
