import type { RouteState } from '@/lib/route-client'
import {
	isRealRoutingMode,
	isRetryableFailure,
	REAL_ROUTING_MODES,
	realRouteRequest,
	type RealRoute,
	type RoutableEndpoint,
	type RouteFailureReason,
	type RouteRequest,
	type TrafficSpeed,
} from '@/lib/routing'
import type { MapLine } from '@/lib/map-geometry'
import type { TransportMode } from '@/lib/transport'

// Real routing on /transport: the car is routed by 2GIS's Routing API.
// (Walking, scooter and metro are archived — see docs/FUTURE_FEATURES.md.) The two are kept apart here — this
// module decides which one the screen is showing and never blends them into
// one number.

// An unselected mode never reaches /api/directions — not even to fill in its
// own pill — so the selected mode is the only thing ever fetched.
export const REAL_ROUTED_MODES: readonly TransportMode[] = REAL_ROUTING_MODES

export function isRealRoutedMode(mode: TransportMode) {
	return isRealRoutingMode(mode)
}

// What a real route of this mode is called in the status card and in the
// "no route" sentence.
const ROUTE_NOUN: Record<TransportMode, string> = {
	car: 'Avtomobil marshruti',
}

export function routeNoun(mode: TransportMode) {
	return ROUTE_NOUN[mode]
}

// The request /transport hands useRoute(): null unless the mode is routed
// for real *and* both ends are real points (see realRouteRequest — the
// approximate city centre never qualifies).
export function transportRouteRequest({
	mode,
	origin,
	destination,
}: {
	mode: TransportMode
	origin: RoutableEndpoint | null | undefined
	destination: RoutableEndpoint | null | undefined
}): RouteRequest | null {
	if (!isRealRoutedMode(mode)) return null
	return realRouteRequest({ origin, destination, mode })
}

// Minutes as the screen prints them. Never 0: a route that exists takes
// time, and "0 daq" reads as a bug.
export function routeMinutesFromSeconds(durationSeconds: number) {
	return Math.max(1, Math.round(durationSeconds / 60))
}

export function routeKmFromMeters(distanceMeters: number) {
	return distanceMeters / 1000
}

export type EstimatedFigures = { source: 'estimate'; minutes: number; distanceKm: number }
export type RealFigures = { source: '2gis'; minutes: number; distanceKm: number }

// What the screen shows for the *selected* mode.
//   estimate       — a mode that is not routed for real: lib/eta.ts as before
//   real           — 2GIS answered for this exact request
//   loading        — a real request is open; nothing is shown as its answer
//   unavailable    — 2GIS could not give a route; never replaced by the demo
//   needs-location — a real-routed mode was asked for, but the origin (or
//                    destination) is not a real point, so nothing was requested
export type ActiveRoute =
	| { status: 'estimate'; figures: EstimatedFigures }
	| { status: 'real'; figures: RealFigures; route: RealRoute }
	| { status: 'loading' }
	| { status: 'unavailable'; reason: RouteFailureReason; retryable: boolean }
	| { status: 'needs-location' }

export function activeTransportRoute({
	mode,
	estimate,
	request,
	state,
}: {
	mode: TransportMode
	estimate: { minutes: number; distanceKm: number }
	request: RouteRequest | null
	state: RouteState
}): ActiveRoute {
	if (!isRealRoutedMode(mode)) {
		return { status: 'estimate', figures: { source: 'estimate', ...estimate } }
	}
	if (!request || state.status === 'idle') return { status: 'needs-location' }
	if (state.status === 'loading') return { status: 'loading' }
	if (state.status === 'unavailable') {
		return {
			status: 'unavailable',
			reason: state.reason,
			retryable: isRetryableFailure(state.reason),
		}
	}
	return {
		status: 'real',
		route: state.route,
		figures: {
			source: '2gis',
			minutes: routeMinutesFromSeconds(state.route.durationSeconds),
			distanceKm: routeKmFromMeters(state.route.distanceMeters),
		},
	}
}

// Minutes and kilometres for the selected mode, or null while there are
// none to show honestly (a real route loading, unavailable or waiting for a
// fix).
export function activeFigures(active: ActiveRoute): EstimatedFigures | RealFigures | null {
	return active.status === 'estimate' || active.status === 'real' ? active.figures : null
}

// What RouteMap draws. The demo line (straight, painted in illustrative
// traffic colours, with problem pins placed along it and the legend that
// explains the colours) belongs to estimated modes only. A real route is
// its own line, coloured only where 2GIS measured traffic
// (realRouteMapLines); a real-routed mode still waiting for, or denied, a
// route gets no line at all — never the demo line standing in for it.
export type RouteLineKind = 'demo' | 'real' | 'none'

export function routeMapLayers({
	showRoute,
	lineKind,
}: {
	showRoute: boolean
	lineKind: RouteLineKind
}) {
	const line: RouteLineKind = showRoute ? lineKind : 'none'
	return {
		line,
		problemPins: line === 'demo',
		trafficLegend: line === 'demo',
	}
}

// --- Real traffic on the map -----------------------------------------------
// A real route is drawn once in the brand colour — clear road included — and
// only the stretches 2GIS reports as slow or jammed are painted over it, in
// muted amber and muted red. Nothing is painted where 2GIS said nothing, so
// the colours are 2GIS's measurement and never an illustration. 
export const REAL_ROUTE_COLOR = '#6c47e0'
const TRAFFIC_LINE_COLOR: Partial<Record<TrafficSpeed, string>> = {
	slow: '#c99a4b',
	jam: '#b4564e',
}

export function realRouteMapLines(route: Pick<RealRoute, 'geometry' | 'traffic'>): MapLine[] {
	if (route.geometry.length < 2) return []
	const base: MapLine = { id: 'route-real', color: REAL_ROUTE_COLOR, coordinates: route.geometry, zIndex: 1 }
	const overlays = route.traffic.flatMap((segment, index): MapLine[] => {
		const color = TRAFFIC_LINE_COLOR[segment.speed]
		if (!color || segment.geometry.length < 2) return []
		return [{ id: `route-traffic-${index}`, color, coordinates: segment.geometry, zIndex: 2 }]
	})
	return [base, ...overlays]
}

// How much of the route 2GIS reports as slow or jammed, in metres. null when
// 2GIS gave no traffic at all — "no data" is never shown as "no traffic".
export function trafficCongestionMeters(route: Pick<RealRoute, 'traffic'>): number | null {
	if (route.traffic.length === 0) return null
	return route.traffic
		.filter(segment => segment.speed === 'slow' || segment.speed === 'jam')
		.reduce((total, segment) => total + segment.distanceMeters, 0)
}

export function routeLineKind(active: ActiveRoute): RouteLineKind {
	if (active.status === 'estimate') return 'demo'
	if (active.status === 'real') return 'real'
	return 'none'
}

// Customer-facing words for a real route that could not be had. Coarse on
// purpose: the reason decides the sentence and whether retrying is offered,
// never what the provider said.
export function routeUnavailableMessage(reason: RouteFailureReason, mode: TransportMode) {
	if (reason === 'rate_limited') {
		return "Juda ko'p so'rov yuborildi. Birozdan keyin qayta urinib ko'ring."
	}
	if (reason === 'no_route') {
		return `Bu manzillar orasida ${routeNoun(mode).toLowerCase()} topilmadi`
	}
	if (reason === 'config' || reason === 'invalid') return 'Marshrut hozircha mavjud emas'
	return 'Marshrutni yuklab bo‘lmadi'
}
