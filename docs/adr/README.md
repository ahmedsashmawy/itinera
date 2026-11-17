# Architecture Decision Records

Seven decisions, one page each. They are the ones that are hard to reverse, surprising without context, and a real trade-off — section 14 of the brief asks for exactly that justification.

| ADR | Decision | Requirements |
|---|---|---|
| [0001](0001-transactional-inventory.md) | Transactional inventory over compensating writes | FLT-22, FLT-27, HTL-06, HTL-18 |
| [0002](0002-tags-as-bounded-array.md) | Tags as a bounded array on the post | BLG-08, BLG-09 |
| [0003](0003-moderator-bound-by-provider-fields.md) | A moderator is bound to one provider by user fields | ACC-13, GEN-08 |
| [0004](0004-integer-minor-units-one-platform-currency.md) | Integer minor units and one platform currency | PAY-01, PAY-04, ITN-14, ITN-18 |
| [0005](0005-one-session-read-per-request.md) | One session read per request, throttled activity write | ACC-06, ACC-19 |
| [0006](0006-two-httponly-cookies.md) | Two httpOnly cookies per ACC-19 | ACC-04, ACC-06, ACC-19 |
| [0007](0007-flight-completion-trigger.md) | Flight completion on departure | GEN-11, FLT-23 |

Format: Context, Decision, Consequences, Alternatives rejected, References. Status is `Accepted` for all seven on 17/11/2026; changing one needs a new ADR, not an edit here.
