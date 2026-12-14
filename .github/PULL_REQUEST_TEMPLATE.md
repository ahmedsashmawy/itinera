## Requirement IDs

<!-- Every ID this PR touches. One PR, one concern; drop anything unrelated. -->

- 

## What changed

<!-- Two or three lines. What the reviewer will find, not a file list. -->

## How it was verified

<!-- Paste the command and the real result. "Works" is not a result. -->

Backend:
```
npm run build
npm run lint
npm run e2e:<spec>
```

Frontend (Milestone 2):
```
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
npx playwright test <spec>
```

## Self-check

- [ ] Every requirement ID above appears in the branch, commits, and PR title/body
- [ ] Backend: DTO validation, role guard, ownership check, and Swagger example are in place
- [ ] Frontend: rendering strategy matches `docs/frontend/routes.csv` and `docs/adr/0009-rendering-strategy-matrix.md`
- [ ] Frontend: zero tokens in `localStorage`/`sessionStorage`; server calls use `serverApiFetch` (ISR routes stay cookie-free)
- [ ] Frontend: responsive check verified at `390px`, `768px`, and `1280px`; shared `src/app/layout.tsx`, `globals.css`, `components/ui/*`, `components/kibo/*`, `components/shared/*`, `src/lib/*` untouched unless Gate PR
- [ ] The diff touches only this requirement's files and contains no secret, token, password or `.env` value
- [ ] `AI_PROMPTS.txt` has an entry if AI produced any of this
- [ ] Comments from the previous review are resolved

## Reviewer

Sayed reviews before merge; Mohannad (P5) reviews Sayed's own PRs. `develop` is the target; `main` only at release.
