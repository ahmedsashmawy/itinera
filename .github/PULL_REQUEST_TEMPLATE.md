## What changed

<!-- Two or three lines summarizing the change and motivation. -->

## How it was verified

<!-- Paste the command and the real result. -->

Backend:
```
cd backend && npm run lint && npm run lint:oxlint && npm run build && npm test
```

Frontend:
```
cd frontend && npm run typecheck && npm run lint && npm run lint:oxlint && npm run lint:design && npm test && npm run build
```

## Checklist

- [ ] Backend: DTO validation, role guard, ownership check, and OpenAPI schema updated (`npm run export:openapi` + `frontend npm run gen:api`) if contract changed
- [ ] Frontend: rendering strategy matches `docs/frontend/routes.csv` and `docs/adr/0009-rendering-strategy-matrix.md`
- [ ] Frontend: zero tokens in `localStorage`/`sessionStorage`; server calls use `serverApiFetch` (ISR routes stay cookie-free)
- [ ] Frontend: responsive check verified at `390px`, `768px`, and `1280px`
- [ ] No secrets, tokens, passwords, or `.env` values in the diff
