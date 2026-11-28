<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# SmartCity V1 scope

- **Scope: Parking + Car Routing for Tashkent only.** Queues, service bookings, transit/metro, favorites and news were removed; they live at git tag `archive/full-prototype-v0` and are catalogued in `docs/FUTURE_FEATURES.md`. Do not reintroduce them without being asked.
- **State:** one persisted blob in `localStorage` under `smartcity-v1` (`src/lib/account-storage.ts` owns every key). Side keys: `smartcity-parking-filters`, `smartcity-parking-meta-<reservationId>`.
- **Layout:** `src/app` (routes: welcome, home, map, parking, transport, reservation, session, receipt, profile, `api/directions`), `src/components`, `src/context` (app + location providers), `src/data` (parking and destination data), `src/hooks`, `src/lib` (pure logic with colocated Vitest tests).
- **Env:** `NEXT_PUBLIC_MAPGL_API_KEY` (browser) and `DGIS_ROUTING_API_KEY` (server only) must be different keys. Never commit real keys.
- **Checks:** `pnpm test`, `pnpm test:tz`, `pnpm lint`, `pnpm build`.
