# Working on 0/52

Use Node 22. Run `npm ci`, `npx playwright install chromium webkit` and `npm run doctor` in a fresh checkout. The app runs without Postgres, object storage or Redis.

## Iterate

- Use `npm run dev` for the real browser clock. Use `npm run dev:demo` for sample photos. Open the printed URL. Reset only the sandbox with `?fixture=empty`.
- Pick `dev:normal`, `dev:monday`, `dev:year-end` or `dev:week53` for repeatable dates. The sandbox port depends on the checkout. Set PORT to override it. Use one interactive dev server per checkout.
- Run `npm run check:fast` during an edit. Run `npm run check` before handoff. Use `npm run test:watch` when changing logic. Include a failing regression case before fixing a bug.
- Playwright starts a separate dev server with a fixed clock. Use `E2E_PORT` for a port collision. Do not reuse an interactive server or a real browser profile for automated resets.

## What to verify

| Change | Additional checks |
| --- | --- |
| Week, streak or ownership rules | Unit tests with explicit instants and cross-year cases |
| Database, legacy import or save | Unit tests and `npm run test:e2e` for persistence and tab conflicts |
| Authentication, grid, feed, export or lightbox | `npm run test:browsers` for Chromium, mobile and WebKit |
| Build or dependencies | `npm run build && npm run smoke:build` |
| Docker or Fly | `npm run smoke:container` |
| Release | `npm run verify` and inspect any failures before deploying |

For a failed browser run, inspect `playwright-report/index.html` and traces under `test-results/`. Report the checks run and any unverified behavior. Never deploy, push, or reset a real photo library as a side effect of verification.

## Invariants

- The profile lives in `src/app/u/[handle]/profile-client.tsx`. Only the owner can edit. The wordmark changes Sunday midnight ET. The upload slot changes Monday noon ET. Week 53 has no slot. Preserve ISO year and week together.
- Keep the thumbnail and full photo atomic in `src/lib/photoDb.ts`. Recheck time and the previously seen version inside the write transaction in `savePhoto.ts`. Preserve refused legacy entries and newer photos.
- `clientStore.ts` refreshes other tabs. Opening the lightbox freezes its order. Keep the selected photo stable across updates.
- Keep all developer controls, fake clocks and seeds out of production. Preserve the Webpack production build unless a bundle comparison justifies changing it.
