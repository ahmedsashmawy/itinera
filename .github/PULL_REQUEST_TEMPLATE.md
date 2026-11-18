## Requirement IDs

<!-- Every ID this PR touches. One PR, one concern; drop anything unrelated. -->

- 

## What changed

<!-- Two or three lines. What the reviewer will find, not a file list. -->

## How it was verified

<!-- Paste the command and the real result. "Works" is not a result. -->

```
npm run build
npm run lint
npm run e2e:<spec>
```

## Self-check

- [ ] Every requirement ID above appears in the commit messages and the Swagger summary
- [ ] DTO validation, role guard and ownership check are in place for every new endpoint
- [ ] The diff touches only this requirement's files
- [ ] No secret, token, password or `.env` value in the diff
- [ ] `AI_PROMPTS.txt` has an entry if AI produced any of this
- [ ] Comments from the previous review are resolved

## Reviewer

Sayed reviews before merge; Mohannad (P5) reviews Sayed's own PRs. `develop` is the target; `main` only at release.
