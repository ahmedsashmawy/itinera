# ADR-0002: Tags as a bounded array on the post

- **Status:** Accepted
- **Date:** 17/11/2026
- **Owners:** P7 (blog), P1 (schema review)
- **Requirements:** BLG-08, BLG-09

## Context

A post carries up to five tags of at most 30 characters each (BLG-08). Tags are searchable, clickable, and lists of matching posts are public. BLG-09 orders results by interaction score, which is a computed sum of likes and comments.

The obvious relational shape — a `tags` collection and a join collection — buys tag rename and tag merge. The requirements ask for neither. What they do ask for is a write path where every post save validates the cap, and a read path that filters published posts by one tag.

## Decision

`tags` is a `string[]` on the post, at most five entries of at most 30 characters. The cap is enforced in the DTO and again in the service.

`GET /api/tags` and `GET /api/tags/:tag/posts` are served by aggregation over the posts collection. `{ tags: 1 }` is a multikey index, combined with the existing `{ status, score, createdAt }` index for the ordered list.

There is no tags collection and no post_tags join.

## Consequences

- One write per post save; no orphan tag rows and no join.
- Renaming or merging a tag is a multi-document update, which the product does not require. If it ever does, it becomes a migration, not a schema change.
- The tag cloud is derived, so a tag disappears when its last post does — the correct behaviour for this product.
- The five-tag cap is a validation rule in two places; a test asserts both.

## Alternatives rejected

- **`tags` + `post_tags`.** Correct for a tag taxonomy, three writes and two joins for a feature the brief does not ask for.
- **A free-text tags string.** No cap, no index, no filtering.
- **A separate `tags` collection with an array of post ids.** Unbounded document growth and a second place to keep consistent.

## References

- `docs/PLAN.md` section 5 (posts, indexes) and section 6 (blog rules)
- `docs/api-conventions.md` sections 5 (lists) and 12 (paths)
