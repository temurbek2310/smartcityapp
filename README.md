# SmartCity V1

Mobile-first PWA for **Tashkent drivers**: car routing with 2GIS, destination parking discovery, reservation, an active parking timer, entry/exit QR and a receipt.

V1 is deliberately **Parking + Car Routing only**. The full V0 prototype is preserved at git tag `archive/full-prototype-v0`; deferred features are catalogued in [`docs/FUTURE_FEATURES.md`](docs/FUTURE_FEATURES.md).

## Tech stack

Next.js 16 (App Router, webpack mode) · React 19 · TypeScript · Tailwind CSS 4 · `@2gis/mapgl` · 2GIS Routing API · Serwist (PWA) · Zod · Vitest · pnpm

> Next.js 16 differs from older versions. Read `node_modules/next/dist/docs/` before changing framework-level code.

## Active routes

| Route | Purpose |
| --- | --- |
| `/` | Redirects to `/welcome` |
| `/welcome` | Onboarding, phone + OTP login, profile (name, vehicle plate) |
| `/home` | Search, nearby parking |
| `/map` | Full-screen parking map |
| `/parking`, `/parking/[id]` | Parking list with filters, parking detail and booking |
| `/transport` | Car routing to a destination, with parking near it |
| `/reservation/[id]` | Reservation, QR and countdown |
| `/session/[id]` | Active parking timer, extension, exit |
| `/receipt/[id]` | Receipt |
| `/profile` | Profile, vehicle, logout, reset |
| `POST /api/directions` | Server-side 2GIS car routing proxy |

## Real vs. simulated

**Real**
- 2GIS MapGL map tiles in the browser.
- Car routing: the browser calls `POST /api/directions`, which calls the 2GIS Routing API server-side (the routing key never reaches the client).

**Simulated (V1 demo)**
- SMS login: any 9-digit `+998` number works; the OTP is always `123456`.
- Parking availability: deterministic, not from operators.
- Payments: mock provider; gate entry/exit QR scans are simulated.
- Persistence: browser `localStorage` only (main key `smartcity-v1`).

## Setup

Prerequisites: Node.js `>=20.9`, pnpm 10.

```bash
pnpm install
cp .env.example .env.local   # then fill in the two keys
pnpm dev                     # http://localhost:3000
```

Environment variables (names only):

| Name | Used by | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_MAPGL_API_KEY` | Browser (map rendering) | Public by design |
| `DGIS_ROUTING_API_KEY` | Server (`/api/directions`) | Must be a **separate** key from the MapGL one, with the Routing product enabled. Without it routing answers `unavailable` |
| `DEV_ALLOWED_ORIGINS` | Dev server (optional) | Comma-separated bare hostnames allowed to reach `pnpm dev`, e.g. a phone on your LAN |
| `NEXT_PUBLIC_SITE_URL` | Metadata/sitemap (optional) | Defaults to `http://localhost:3000` |

Scripts:

```bash
pnpm dev        # dev server (webpack)
pnpm test       # Vitest
pnpm test:tz    # tests under other time zones
pnpm lint
pnpm build      # production build (enables the service worker)
pnpm start      # serve the production build
```

## Deploy on Vercel

1. Import the repository in Vercel (framework: **Next.js**, package manager: **pnpm**, build command: `pnpm build`). `vercel.json` pins the serverless region to `fra1` (Frankfurt, closest to Tashkent).
2. Add the required environment variables in **Project Settings → Environment Variables**:
   - `NEXT_PUBLIC_MAPGL_API_KEY` — 2GIS MapGL JS key (browser).
   - `DGIS_ROUTING_API_KEY` — separate 2GIS Routing API key (server-only).
   - *(Optional)* `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` — for shared multi-instance rate limiting on `POST /api/directions` (falls back to in-memory limiting if unset).
3. **Post-deploy checks:**
   - Open `/map` and `/transport` over HTTPS and confirm GPS geolocation permission works and 2GIS MapGL tiles load.
   - Request a car route on `/transport` and confirm `POST /api/directions` returns `200` with no keys in responses or logs.
   - Verify `public/sw.js` is served and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Permissions-Policy`) are present.

## Known gaps & next steps

- **`/api/directions` uses in-memory rate limiting by default.** Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for shared limits across multiple serverless instances.
- **No backend or database.** Accounts, reservations and receipts live in `localStorage`; a real API and DB are required for multi-device use and real availability.
- **Simulated integrations:** SMS/OTP provider, payment provider, parking-operator availability and gate hardware.
- **Dev geolocation** falls back to a Tashkent demo position; verify real GPS on a production build over HTTPS.
- **Legacy naming:** some CSS classes keep the old `citygo-*` prefix (cosmetic). Old `citygoo-*` storage keys are migrated to `smartcity-*` on first read.
- Parking edge cases worth hardening: full-lot alternative suggestions, 30/10-minute timer reminders, extending a session when the neighbouring slot is taken.
- Deferred features (queues, service bookings, transit, favorites, news): see [`docs/FUTURE_FEATURES.md`](docs/FUTURE_FEATURES.md); restore from `archive/full-prototype-v0`.
