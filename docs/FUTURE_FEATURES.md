# Deferred features (V2+)

SmartCity V1 is **Parking + Car Routing only** (Tashkent). Everything else from the
full prototype was removed from the active tree and lives in git:

- **Archive tag:** `archive/full-prototype-v0`

Restore a file or folder:

```bash
git checkout archive/full-prototype-v0 -- <path> [<path> ...]
git show archive/full-prototype-v0:<path>      # just read it
git diff archive/full-prototype-v0 -- <path>   # see what V1 changed in a kept file
```

Paths below are relative to the repo root. "Kept-but-trimmed" files (e.g.
`src/context/app-context.tsx`, `src/lib/types.ts`) must be merged by hand from the tag —
check them out to a scratch location (`git show tag:path > /tmp/x`) and re-apply the
removed parts, do not blindly overwrite.

**Storage:** V1 persists to `smartcity-v1` (was `smartcity-mvp-v1`). The legacy blob and
`citygoo-place-favorites` (legacy key) are deleted on reset/delete. To restore a module, add its
fields to `SmartCityState`/`initialState`, to the persisted object in `AppProvider`, and
bump the key again (`smartcity-v2`) if the old shape would not hydrate.

---

## 1. Electronic Queues

**Purpose / flow.** Browse organisations (banks, clinics, gov, cafés, auto), pick a
service and optionally a desk/time slot, take a numbered ticket («Hozir» or booked
ahead). Ticket moves scheduled → waiting → called → arrived → served/cancelled, driven
by the clock (booked tickets join the line near their slot) and demo "advance" taps.
Queue forecast card, desk grid, notification when called.

**Routes**
- `src/app/(app)/queues/page.tsx`
- `src/app/(app)/queue-ticket/[id]/page.tsx` (renders `components/booking/booking-detail.tsx`)

**Components** — `src/components/queues/{desk-grid,queue-forecast-card,queue-org-card,queue-ticket-card,take-ticket-sheet}.tsx`;
shared detail view `src/components/booking/booking-detail.tsx`.

**Lib / data / tests**
- `src/lib/queue-desks.ts` (+ `.test.ts`) — desk availability engine
- `src/lib/booking-conflicts.ts` (+ `.test.ts`) — `findLiveQueueTicket`, `findQueueDeskClash`, queue half of conflicts
- `src/lib/booking-lifecycle.ts` (+ `.test.ts`) — `isQueueTicketLive`, `arrive/serve/cancelQueueTicket`, `queueTicketStatusAt`, `reconcileQueueTicket(s)`, `QUEUE_*` constants
- `src/lib/booking-journey.ts` — `queueTicketJourney`, `QUEUE_CANCEL_LABEL`
- `src/lib/booking-qr.ts` — `queueTicketQrPayload`, `queueTicketReference`, QR type `'queue'`
- `src/lib/bookings.ts` — `queueTicketRowStatus`, `queueTicketHref`, queue rows in the Booking Center
- `src/lib/lexicon.ts` — `QUEUE_*`, `TICKET_NOUN`, `deskNoun`, `queueActionLabel`
- `src/lib/service-slots.ts` — `queueSlotTimes`, `defaultQueueSelection`, `QUEUE_NOW_SLOT`, `QUEUE_SLOT_STEP_MINUTES`
- `src/data/queue-orgs.ts` (+ `.test.ts`) — `QUEUE_ORGS`, `getQueueOrg(ByPlace)`, `placeQueueWaitMinutes`
- `src/lib/route-endpoints.ts` — `queue:<orgId>` endpoint prefix; `src/lib/navigation.ts` — `{ from: 'queueOrg' }` source; `src/lib/map-objects.ts` — `'queue'` catalog kind (`getQueueOrgByPlace`)

**Types** (`src/lib/types.ts`): `QueueTicket`, `QueueTicketStatus`, `QueueOrg`, `QueueService`,
`QueueDesk`, `QueueDeskKind`, `QueueForecastPoint`, `QueueCategory`.
**State:** `queueTickets: QueueTicket[]`, `favoriteQueueOrgs: string[]`.
**Context API:** `takeQueueTicket`, `advanceQueueTicket`, `arriveQueueTicket`,
`completeQueueTicket`, `cancelQueueTicket`, `toggleQueueOrgFavorite`; 60 s
`reconcileBookingLifecycles` tick; `liveBookingCount` must count live tickets again.

**Re-enable checklist:** restore the files + types/state; re-add nav entry; add queue
tickets to `liveBookingCount` (logout/delete guard) and `USER_ACTIVITY_KEYS`; restore
the `'queue'` kind in `map-objects`/`navigation`/`route-endpoints`; `data/places.ts`
venues are the queue orgs' `placeId` anchors.

---

## 2. Service Bookings (table, cinema, clinic, event)

**Purpose / flow.** Book a restaurant table (day, time, duration, seating area; optional
parking hand-off), cinema seat, clinic slot or event ticket. Lifecycle upcoming → active
→ completed on the clock, or cancelled. Booking Center lists parking + queue + service
bookings in one list with live/history tabs; detail page with QR and journey actions.

**Routes** — `src/app/(app)/bookings/page.tsx`, `src/app/(app)/booking/[id]/page.tsx`

**Components** — `src/components/booking/{booking-detail,service-booking-sheet,table-booking-flow,table-parking-offer}.tsx`
(`qr-tile.tsx` is kept: parking uses it. It replaced `booking-qr-panel.tsx`.)

**Lib / data / tests**
- `src/lib/bookings.ts` (+ `.test.ts`) — `bookingRows`, `resolveBookingDetail`, `serviceBookingDraft`, `serviceBookingRowStatus`, `ServiceBookingDraft`
- `src/lib/booking-bridge.ts` (+ `.test.ts`) — table → parking hand-off
- `src/lib/booking-detail.test.ts`
- `src/lib/booking-conflicts.ts` — `findConflictingServiceBooking`
- `src/lib/booking-lifecycle.ts` — `isServiceBookingLive`, `serviceBookingStatusAt`, `expectedEndAt`, `reconcileServiceBookings`, `FALLBACK_*_MINUTES`
- `src/lib/booking-journey.ts` — `serviceBookingJourney`, `presentActionLabel`, `ACTION_LABELS` (non-parking)
- `src/lib/booking-qr.ts` — `serviceBookingQrPayload`, `serviceBookingReference`, QR type `'booking'`
- `src/lib/service-slots.ts` (+ `.test.ts`) — `slotTimes`, `SAME_DAY_SLOTS`, `TABLE_DURATIONS`, `daySlots`, `firstOpenSlot`, `resolveSlotTime`, `defaultBookingSelection`, `serviceWhenLabel`
- `src/lib/lexicon.ts` — `TABLE_BOOK_LABEL`, `TAKEAWAY_*`, `CLINIC_BOOK_LABEL`
- `src/data/places.ts` — `tableBookablePlaces`, `tableSeatingAreas`, `DEFAULT_SEATING_AREA`
- `src/data/events.ts` (shared with §3)

**Types:** `BookingKind`, `ServiceBooking`, `ServiceBookingKind`, `ServiceBookingStatus`.
**State:** `serviceBookings: ServiceBooking[]`.
**Context API:** `createServiceBooking`, `cancelServiceBooking`, `SERVICE_CANCEL_MESSAGE`.

**Re-enable checklist:** restore `/bookings` as the 3rd/center tab; give `/parking`'s
"Bronlarim" list over to it (V1 builds a reservation-only list with
`reservationRowStatus`); add `serviceBookings` to `liveBookingCount`; `ParkingBookingSheet`
already supports the table hand-off via `booking-meta`.

---

## 3. News, Notifications, Favorites, Events, Premium

**Purpose / flow.** City/road news feed (closures that name affected parking lots),
event list, in-app notification feed (booking/timer/parking/payment/queue) with
per-type preferences and 30/10-minute parking-timer alerts, Favorites tabs (parking,
places, queues, routes, events), Premium upsell and payment-method cards in Profile.

**Routes** — `src/app/(app)/news/page.tsx`, `src/app/(app)/notifications/page.tsx` (redirect to `/news`),
`src/app/(app)/favorites/page.tsx`

**Components** — `src/components/news/notification-list.tsx`; profile sheets (premium,
payments, notifications) inside `src/app/(app)/profile/page.tsx`; heart toggle and
"Marshrutni saqlash" button in `parking/[id]/page.tsx` and `transport/page.tsx`;
`/parking` road-alert banner; bottom-nav unread badge.

**Lib / data / hooks**
- `src/data/news.ts`, `src/data/events.ts`, `src/data/home-content.ts` (`CATEGORIES`, `SERVICES`, `AI_TIPS`), `src/data/profile.ts` (`PAYMENT_METHODS`, `PREMIUM_PERKS`, `PREMIUM_PRICE_UZS`)
- `src/hooks/use-place-favorites.ts` (localStorage `citygoo-place-favorites` (legacy key))
- `src/lib/map-layers.ts` + `src/hooks/use-map-layers.ts` — layer switches (`parking`, `transit`, `traffic`, `events`, `bike`, `eco`; localStorage `citygoo-map-layers`); `src/lib/home-map.ts` — `buildHomeMapObjects`, transit/bike/event overlay objects, `HOME_BIKE_LINES` (the `MapLine` type now lives in `src/lib/map-geometry.ts`)
- `src/data/city-meta.ts` — per-city weather snapshot (Home/transport weather widgets); the V1 `/home` is a compact rewrite — the full 2,400-line `HomeView` (places, categories, events, services, voice search, AI tips) is at `src/app/(app)/home/page.tsx` in the tag
- `src/lib/navigation.ts` — `{ from: 'event' }` source, `savedRouteHref`; `src/lib/map-objects.ts` — `'event'` kind and the `MAP_CATEGORIES` chips on `/map`

**Types:** `NewsItem`, `NewsCategory`, `NewsSeverity`, `CityEvent`, `AppNotification`,
`NotificationPrefId`, `PaymentMethod`, `PremiumPerk`, `SavedRoute`, `UserProfile.premium`.
**State:** `favorites: string[]` (parking), `favoriteQueueOrgs`, `favoriteEvents`,
`savedRoutes: SavedRoute[]`, `notifications: AppNotification[]`,
`notificationPrefs: Record<NotificationPrefId, boolean>` (defaults: bookingReminders,
freeSpaces, queueTurn, roadClosures on; cityEvents, partnerOffers off).
**Context API:** `toggleFavorite`, `toggleEventFavorite`, `saveRoute`, `removeRoute`,
`setNotificationPref`, `markNotificationRead`, `markAllNotificationsRead`, `unreadCount`;
`makeNotification()` calls inside `login`, reservation mutators; `checkTimers` effect
(30 s interval, ids `timer-<30|10>-<reservationId>`, gated by `notificationPrefs.bookingReminders`).

**Re-enable checklist:** restore state fields + persisted object; re-add the effect and
`makeNotification` calls; restore the Favorites/News tabs; add `USER_ACTIVITY_KEYS`
entries (`favorites`, `savedRoutes`, `notifications`, …) so logout clears them; add
`citygoo-place-favorites` (legacy key) back to `USER_OWNED_KEYS`.

---

## 4. Multi-mode transit & metro (walk, scooter, public transport)

**Purpose / flow.** `/transport` mode selector (car / metro / scooter / walk) with real
2GIS routes for each: car, pedestrian and scooter via the Routing API, metro via the
Public Transport API with leg-by-leg boarding/transfer UI; demo content (facts, timeline,
in-app turn-by-turn, driving tips, alternatives, buses, metro lines, micro-mobility,
"current situation" weather/traffic, AI recommendation card).

**Lib / API / tests**
- `src/lib/two-gis-transit.ts` — Public Transport API request/normaliser
- `src/app/api/directions/route.ts` — `isRoadRoutingMode ? routing : transit` branch (+ `route.test.ts` cases for walk/scooter/metro)
- `src/lib/two-gis-routing.ts` — `pedestrian`/`scooter` route types; `src/lib/routing.ts` — `REAL_ROUTING_MODES = ['car','walk','scooter','metro']`, transit-leg validation (`transitLegs`, stop names); (+ `routing.test.ts`)
- `src/lib/transport.ts` — `TransportMode = 'car'|'metro'|'scooter'|'walk'`, `TRANSPORT_MODES`
- `src/lib/transport-route.ts` — `modeCapabilities` per mode, `ROUTE_NOUN`, transit line palette; tests `transport-route.test.ts`, `transport-route-walk.test.ts`, `transport-route-scooter.test.ts`
- `src/lib/eta.ts` — per-mode speeds and fares (metro flat 2 000, scooter 1 800 + 230/min); `src/lib/route-endpoints.ts` — nav hand-off table (`metro: ctx`, `walk: pedestrian`, `scooter: null`)
- `src/data/demo-transport.ts` — `DEMO_ROUTE_FACTS`, `DEMO_ROUTE_TIMELINE`, `DEMO_DRIVING_TIPS`, `DEMO_ALTERNATIVE_ROUTES`, `DEMO_BUSES`, `DEMO_METRO_LINES`, `DEMO_MICRO_OPTIONS`, `DEMO_CURRENT_SITUATION`, `DEMO_ROADWORKS_NOTICE` (V1 keeps only `DEMO_DESTINATIONS`, moved to `src/data/destinations.ts`)

**Components** — `src/components/transport/{transport-mode-selector,public-transport-section,transit-route-status,current-situation,ai-recommendation-card,alternative-routes,driving-recommendation-card,route-timeline,turn-by-turn,route-filters-sheet}.tsx` (the route-filter button/sheet were inert demo toggles);
`route-status.tsx` / `route-summary.tsx` / `route-map.tsx` / `car-route-status.tsx` carried transit branches.
**Env:** the same `DGIS_ROUTING_API_KEY` serves both products.

**Re-enable checklist:** widen `TransportMode`, `REAL_ROUTING_MODES`, `parseDirectionsRequest`
`MODES`; restore the transit branch in the API route; re-add the selector to
`/transport`; restore `eta.ts` tables. `readRouteParams` ignores non-car `?mode=` in V1.
