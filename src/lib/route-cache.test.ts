import { beforeEach, describe, expect, it } from 'vitest'

import {
	clearRouteCacheForTests,
	getCachedRoute,
	ROUTE_CACHE_MAX_ENTRIES,
	ROUTE_CACHE_TTL_MS,
	routeCacheKey,
	setCachedRoute,
} from '@/lib/route-cache'
import type { RealRoute, RouteRequest } from '@/lib/routing'

const REQUEST: RouteRequest = {
	origin: { lat: 41.31108, lng: 69.27968 },
	destination: { lat: 41.33983, lng: 69.21938 },
	mode: 'car',
}

const ROUTE: RealRoute = {
	status: 'ok',
	source: '2gis',
	mode: 'car',
	distanceMeters: 6400,
	durationSeconds: 840,
	geometry: [
		[69.27968, 41.31108],
		[69.21938, 41.33983],
	],
	alternatives: [],
	maneuvers: [],
	traffic: [],
}

describe('routeCache', () => {
	beforeEach(() => {
		clearRouteCacheForTests()
	})

	it('rounds coordinates to 4 decimal places for cache keys', () => {
		const jittered: RouteRequest = {
			origin: { lat: 41.31111, lng: 69.27971 },
			destination: { lat: 41.33981, lng: 69.21941 },
			mode: 'car',
		}
		expect(routeCacheKey(REQUEST)).toBe(routeCacheKey(jittered))
	})

	it('returns cached routes within TTL and expires them afterwards', () => {
		const start = 1_000_000
		setCachedRoute(REQUEST, ROUTE, start)
		expect(getCachedRoute(REQUEST, start + ROUTE_CACHE_TTL_MS - 1)).toEqual(ROUTE)
		expect(getCachedRoute(REQUEST, start + ROUTE_CACHE_TTL_MS)).toBeNull()
	})

	it('evicts oldest entries when exceeding max size', () => {
		const start = 1_000_000
		for (let i = 0; i < ROUTE_CACHE_MAX_ENTRIES + 5; i++) {
			setCachedRoute(
				{
					...REQUEST,
					origin: { lat: 41.3 + i * 0.001, lng: 69.2 },
				},
				ROUTE,
				start,
			)
		}
		// First entry should have been evicted.
		expect(getCachedRoute({ ...REQUEST, origin: { lat: 41.3, lng: 69.2 } }, start)).toBeNull()
		// Latest entry should still be cached.
		expect(
			getCachedRoute(
				{ ...REQUEST, origin: { lat: 41.3 + (ROUTE_CACHE_MAX_ENTRIES + 4) * 0.001, lng: 69.2 } },
				start,
			),
		).toEqual(ROUTE)
	})
})
