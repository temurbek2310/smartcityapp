'use client'

import { useMemo, useState } from 'react'

import { useLocation } from '@/context/location-context'
import { useRoute } from '@/hooks/use-route'
import { destinationParkingsFor } from '@/lib/destination-parking'
import { estimateMinutesForMode } from '@/lib/eta'
import { distanceKm } from '@/lib/geo'
import { routeFrame } from '@/lib/map-geometry'
import {
	externalNavigationDestination,
	externalNavigationHref,
	externalNavigationOrigin,
	resolveRouteEndpoint,
} from '@/lib/route-endpoints'
import { routeVariant } from '@/lib/routing'
import {
	activeFigures,
	activeTransportRoute,
	realRouteMapLines,
	transportRouteRequest,
} from '@/lib/transport-route'
import { DEFAULT_TRANSPORT_MODE } from '@/lib/transport'
import type { Reservation } from '@/lib/types'

// V1 routes by car only: the mode is fixed.
const MODE = DEFAULT_TRANSPORT_MODE

// Everything the map's route mode needs about one car trip, from the ids the
// screen's state holds: the two ends, 2GIS's real answer (and which of its
// alternatives is on show), the line and camera frame to draw, the 2GIS
// hand-off, and the parking beside the destination. It is the same chain the
// old /transport screen ran — resolveRouteEndpoint → transportRouteRequest →
// useRoute → activeTransportRoute — so «real route or nothing» holds: no GPS
// fix means no request, and a failed one is never replaced by an estimate.
export function useCarRoute({
	destinationId,
	originId,
	reservations,
}: {
	destinationId: string | null
	originId: string
	reservations: readonly Reservation[]
}) {
	const { position, status, requestLocation } = useLocation()
	const gpsReady = position !== null

	// A stale ?from= that no longer resolves falls back to the live position,
	// which is the default anyway and is never presented as anything else.
	const origin = useMemo(
		() =>
			resolveRouteEndpoint(originId, position) ?? resolveRouteEndpoint('me', position)!,
		[originId, position],
	)
	// No substitute: a destination that will not resolve is "nowhere chosen".
	const destination = useMemo(
		() => (destinationId ? resolveRouteEndpoint(destinationId, position) : null),
		[destinationId, position],
	)

	const request = transportRouteRequest({ mode: MODE, origin, destination })
	const realRoute = useRoute(request)

	// Remembered only with the route it was picked from: a new answer starts
	// again on its primary.
	const [variant, setVariant] = useState<{ key: string; index: number } | null>(null)
	const variantIndex =
		realRoute.status === 'ok' && variant?.key === realRoute.key ? variant.index : 0
	const shown =
		realRoute.status === 'ok'
			? { ...realRoute, route: routeVariant(realRoute.route, variantIndex) }
			: realRoute

	// Cheap, and CityMap diffs lines by signature and refits only when the
	// frame's key changes, so none of this needs to be memoized for the map.
	const activeRoute = destination
		? activeTransportRoute({
				mode: MODE,
				estimate: {
					minutes: estimateMinutesForMode(distanceKm(origin, destination), MODE),
					distanceKm: distanceKm(origin, destination),
				},
				request,
				state: shown,
			})
		: null

	const lines = activeRoute?.status === 'real' ? realRouteMapLines(activeRoute.route) : []

	const frame = destination
		? routeFrame({
				origin: origin.approximate ? null : origin,
				destination: destination.approximate ? null : destination,
				lines,
			})
		: null

	const suggestions = useMemo(
		() => (destination ? destinationParkingsFor({ destination, reservations }) : []),
		[destination, reservations],
	)

	const navigateHref = destination
		? externalNavigationHref({
				origin: externalNavigationOrigin(origin, gpsReady),
				destination: externalNavigationDestination(destination, gpsReady),
				mode: MODE,
			})
		: null

	return {
		mode: MODE,
		origin,
		destination,
		// «Mening joylashuvim» as the destination with no fix: nowhere real to go.
		destinationNeedsFix: destination?.kind === 'me' && destination.approximate,
		activeRoute,
		figures: activeRoute ? activeFigures(activeRoute) : null,
		retry: realRoute.retry,
		carRoutes:
			realRoute.status === 'ok'
				? {
						route: realRoute.route,
						selectedIndex: variantIndex,
						onSelect: (index: number) => setVariant({ key: realRoute.key, index }),
					}
				: undefined,
		lines,
		frame,
		suggestions,
		navigateHref,
		locating: status === 'loading',
		requestLocation,
	}
}
