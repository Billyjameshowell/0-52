# Oneper — Deployment notes (V1)

This repo currently runs in **dev-local mode** for data (IndexedDB in the browser) and **dev auth** (cookie set by `DEV_LOGIN` or `/login`).

## Environment variables

### Required for production DB (Fly Postgres)

- `DATABASE_URL` — Postgres connection string.
  - Fly typically sets this via secrets or from `fly pg attach`.

### Dev auth

- `DEV_LOGIN` — enables dev-mode auto-login when set.
  - `DEV_LOGIN=1` → logs in as `dev`
  - `DEV_LOGIN=alice` or `DEV_LOGIN=alice@example.com` → logs in as `alice`
  - unset/falsey → no auto-login (use `/login`)

### Planned (not required yet): Tigris / S3-compatible object storage

- `S3_ENDPOINT` (ex: `https://fly.storage.tigris.dev`)
- `S3_REGION` (ex: `auto`)
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- (optional) `S3_PUBLIC_BASE_URL`

## Prisma / Postgres

Prisma schema is stubbed at `prisma/schema.prisma`.

Commands:

```bash
npm run prisma:generate
npm run prisma:migrate
```

Fly Postgres quick start (example):

```bash
# create Postgres
fly postgres create
# attach to app and set DATABASE_URL
fly postgres attach --app <app> <pg-name>
```

> Once DB-backed flows land, remember to run migrations on deploy.

## Release checks

Start Docker and run `npm run verify` locally. This includes `npm run test:production` against the standalone build and the container check. The command `npm run smoke:container` builds the image, starts it on a temporary loopback port, checks the health endpoint, redirect, pages and CSS, then stops that container.

When authorized to deploy, use `npm run deploy`. It calls Fly and then runs the same HTTP checks against https://oneper.fly.dev. Fly checks `/api/health` during rollout. The GitHub workflow also runs on successful production deployment events or manual dispatch. A direct Fly deployment does not need to emit a GitHub event.

To repeat checks without deploying, run `npm run smoke -- https://oneper.fly.dev`. The smoke test assumes DEV_LOGIN is disabled. It makes read-only requests and never posts a photo.
