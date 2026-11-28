import type { RealRoute, RouteRequest } from '@/lib/routing'

// Short-TTL in-memory cache for POST /api/directions to avoid burning 2GIS quota
// on repeated requests for the same route. Only 'ok' RealRoute responses are cached.

export const ROUTE_CACHE_TTL_MS = 90_000
export const ROUTE_CACHE_MAX_ENTRIES = 200

const CACHE_DECIMALS = 4
const CACHE_SCALE = 10 ** CACHE_DECIMALS

type CacheEntry = {
	route: RealRoute
	expiresAt: number
}

const routeCache = new Map<string, CacheEntry>()

function roundCoord(value: number): number {
	return Math.round(value * CACHE_SCALE) / CACHE_SCALE || 0
}

export function routeCacheKey(request: RouteRequest): string {
	const oLat = roundCoord(request.origin.lat).toFixed(CACHE_DECIMALS)
	const oLng = roundCoord(request.origin.lng).toFixed(CACHE_DECIMALS)
	const dLat = roundCoord(request.destination.lat).toFixed(CACHE_DECIMALS)
	const dLng = roundCoord(request.destination.lng).toFixed(CACHE_DECIMALS)
	return `${request.mode}:${oLat},${oLng}>${dLat},${dLng}`
}

export function getCachedRoute(request: RouteRequest, now: number = Date.now()): RealRoute | null {
	const key = routeCacheKey(request)
	const entry = routeCache.get(key)
	if (!entry) return null

	if (now >= entry.expiresAt) {
		routeCache.delete(key)
		return null
	}

	// Refresh LRU order.
	routeCache.delete(key)
	routeCache.set(key, entry)
	return entry.route
}

export function setCachedRoute(
	request: RouteRequest,
	route: RealRoute,
	now: number = Date.now(),
): void {
	const key = routeCacheKey(request)

	if (routeCache.has(key)) {
		routeCache.delete(key)
	} else if (routeCache.size >= ROUTE_CACHE_MAX_ENTRIES) {
		for (const [k, entry] of routeCache) {
			if (now >= entry.expiresAt) {
				routeCache.delete(k)
			}
			if (routeCache.size < ROUTE_CACHE_MAX_ENTRIES) break
		}
		while (routeCache.size >= ROUTE_CACHE_MAX_ENTRIES) {
			const oldestKey = routeCache.keys().next().value
			if (oldestKey === undefined) break
			routeCache.delete(oldestKey)
		}
	}

	routeCache.set(key, { route, expiresAt: now + ROUTE_CACHE_TTL_MS })
}

export function clearRouteCacheForTests(): void {
	routeCache.clear()
}
