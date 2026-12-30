# 0/52 Project Context

## Overview
Minimalist photo journal PWA — one photo per week, 52 weeks per year.

## Live URL
https://oneper.fly.dev

## Repository
https://github.com/botthew/0-52

## Key Paths
- `/data/.openclaw/workspace/oneper` — project root
- `src/app/u/[handle]/profile-client.tsx` — main profile grid component
- `src/lib/clientStore.ts` — the photos in this browser, in sync across tabs
- `src/lib/photoDb.ts` — IndexedDB: thumbnails and full photos in separate stores
- `src/lib/savePhoto.ts` — crop, recheck the week, write
- `src/lib/legacyPosts.ts` — moves photos out of the old localStorage key `oneper_posts_v2`
- `src/lib/weekTime.ts` — week calculations with ET timezone
- `src/lib/streak.ts` — streak calculation
- `src/lib/stats.ts` — view counts in Upstash Redis (server only)

## Week Logic
- Week boundary: Monday 12:00am ET to Sunday 11:59pm ET (ISO weeks)
- Grace period: Can swap photo until Monday 12:00pm ET
- A photo belongs to an ISO year and week together (2025-12-29 is 2026 week 1)
- Week 53 has no slot: the year is complete, and the next one opens Monday 12:00pm ET
- An empty current week does not end a streak, and neither does a new year
- Wordmark updates: Sunday midnight ET

## Design System
- **Primary button:** black bg, white text
- **Secondary button:** white bg, black border, black text
- **Theme:** Forced light mode, minimalist, zinc color palette
- **Tiles:** 16:9 landscape aspect ratio

## Build
`npm run build` uses webpack because it ships about 13 KB less JavaScript than Turbopack here.

## Current State (2026-02-12)
- ✅ Core upload/display working
- ✅ Year selector on profiles
- ✅ Streaks + completion on profiles (not feed)
- ✅ OG meta tags + social image
- ✅ Git repo initialized, pushed to GitHub
- 🔲 Upstash Redis for view tracking
- 🔲 Resend magic link auth
- 🔲 Postgres + Tigris persistent storage

## Deploy Command
```bash
cd /data/.openclaw/workspace/oneper
export FLYCTL_INSTALL="/data/.fly"; export PATH="$FLYCTL_INSTALL/bin:$PATH"
ACCESS=$(awk -F': ' '/^access_token:/{print $2}' /data/.fly/config.yml)
REFRESH=$(awk -F': ' '/^refresh_token:/{print $2}' /data/.fly/config.yml)
export FLY_ACCESS_TOKEN="$ACCESS,$REFRESH"
flyctl deploy --remote-only
```

## Git Workflow
- Main branch: `main`
- Feature branches for risky changes
- Commit frequently with descriptive messages
