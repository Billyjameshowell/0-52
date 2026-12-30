# 0/52

**One photo per week. 52 weeks. Your visual year.**

A minimalist photo journal app where you capture one moment each week. No likes, no comments, no noise — just your year in 52 photos.

🌐 **Live:** https://oneper.fly.dev

## Features

- 📸 **Weekly uploads** — One photo slot per week (Mon-Sun)
- 🔄 **Grace period** — Swap your photo until Monday 12pm ET, then it's saved forever
- 🖼️ **16:9 landscape** — All photos auto-cropped for a clean, consistent grid
- 📊 **Progress tracking** — See your completion (X/52) and current streak
- 📤 **Share & Export** — Copy profile link or download your grid as PNG
- 📅 **Year selector** — Browse your history by year
- 🔥 **Streaks** — Track consecutive weeks of uploads

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Styling:** Tailwind CSS
- **Hosting:** Fly.io
- **Storage:** IndexedDB in the browser (dev) → Postgres + Tigris (planned)
- **Auth:** Dev-mode cookies → Resend magic links (planned)

## Development

Use Node 22. A fresh checkout needs no database or credentials.

```sh
npm ci
npx playwright install chromium webkit
npm run doctor
npm run dev
```

For sample data run `npm run dev:demo` and **open the printed profile URL**. The browser creates the sandbox database on that origin. You can also use `npm run dev:normal`, `dev:monday`, `dev:year-end` or `dev:week53` to start at a fixed time. Set `NEXT_PUBLIC_DEV_NOW` to an ISO timestamp with a timezone for a custom start.

In the sandbox, visit `/u/alice?fixture=normal`. Replace `normal` with `empty`, `full`, `history`, `social`, `legacy` or `broken` to replace the sample library. `npm run dev:reset` prints the empty fixture link when starting a new sandbox server. A running server can use the link directly. These controls never reset the normal library.

| Command | Use |
| --- | --- |
| `npm run check:fast` | Check types, lint changed source and run related tests. Falls back to full checks for broader changes. |
| `npm run check` | Run TypeScript, cached ESLint and the full unit suite concurrently |
| `npm run test:watch` | Rerun unit tests during edits |
| `npm run test:e2e` | Run Chromium journeys against a dedicated server |
| `npm run test:browsers` | Include WebKit and mobile Chromium |
| `npm run build` | Build with Webpack and scan production JavaScript for sandbox code |
| `npm run test:production` | After building, test the standalone server over HTTP and exercise login, upload, replacement and reload in a fresh Chromium profile |
| `npm run verify` | Run all checks including the production browser test and a container smoke test. Requires Docker. |

Use `npm ci --prefix scripts/assets && npm run assets` only when regenerating icons and the social preview. See [AGENTS.md](AGENTS.md) for the test matrix.

## Deploy

See [deployment checks](docs/DEPLOYMENT.md). Deployment is a separate, explicit operation.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_ANY_WEEK_PICK` | Set to `1` to enable uploading to any week (testing) |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis URL for view tracking (optional) |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token (optional) |

## Roadmap

- [ ] Resend magic link authentication
- [ ] Postgres + Tigris for persistent storage
- [ ] Photo view counters (Upstash Redis)
- [ ] PWA with offline support
- [ ] Push notifications for weekly reminders

## License

MIT
