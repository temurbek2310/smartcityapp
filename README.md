<h1 align="center">SmartCity</h1>

<p align="center">A mobile city app for Uzbekistan: find and reserve parking, book a table or an appointment, join a queue from your phone and plan a trip. The interface is in Uzbek.</p>

<p align="center"><b><a href="https://smartcityuz.vercel.app">Open the live site</a></b></p>

<p align="center"><a href="https://smartcityuz.vercel.app"><img src="docs/preview.jpg" width="300" alt="SmartCity welcome screen on a phone"></a></p>

> [!NOTE]
> This is an MVP that runs on demo data. SMS codes, gate scans, payments and availability are simulated, and nothing is charged. To sign in, enter any 9-digit number after `+998` and use the code `123456`.

## Features

- **Parking:** search, filter and compare car parks on a map, reserve a space, extend the time and get a receipt
- **QR entry and exit:** each reservation has a QR code, a countdown and a live timer
- **Bookings:** restaurant tables, cinema tickets and clinic appointments
- **Queues:** take a place in line at a bank, clinic or public service centre
- **Transport, news and notifications**
- **Favourites and booking history**
- **Installable:** works as an app on the home screen

## Tech stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, 2GIS MapGL, Serwist (service worker), Zod and Vitest.

## Run locally

You need Node.js 20.9 or newer and pnpm 10.

```bash
git clone https://github.com/temurbek2310/smartcityapp.git
cd smartcityapp
pnpm install
cp .env.example .env.local
pnpm dev
```

| Variable | What it is for |
|---|---|
| `NEXT_PUBLIC_MAPGL_API_KEY` | Draws the 2GIS map |
| `DGIS_ROUTING_API_KEY` | Directions, used only on the server. It must be a different key |
| `NEXT_PUBLIC_SITE_URL` | Public address used in link previews (optional) |

Get both 2GIS keys at [dev.2gis.com](https://dev.2gis.com/).

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Start the development server |
| `pnpm build` | Build for production |
| `pnpm test` | Run the tests |
| `pnpm test:tz` | Run the time zone checks |
| `pnpm lint` | Check the code |

## Project structure

```text
src/app/          screens and the directions API
src/components/   interface components
src/data/         demo car parks, places, news and transport
src/lib/          booking, availability, routing and time logic
```

## Good to know

- Your data stays in the browser. **Profile → Reset demo data** clears it.
- In development, location is fixed to Tashkent. The production build uses the real GPS.

## Before a real launch

A shared database, a real SMS gateway, live data from parking operators, gate hardware and an Uzbek payment provider would replace the simulated parts.
