import { getParking } from '@/data/parkings'
import { getPlace } from '@/data/places'
import { mapObjectKey } from '@/lib/map-objects'
import { isTransportMode, type TransportMode } from '@/lib/transport'

// One navigation system for the whole app.
//
// Every «Yo‘nalish» in SmartCity — a lot, a café, a parking reservation —
// ends up here, turns whatever the customer
// was looking at into a single destination id, and opens the one route
// screen with it. Before this, each surface built its own link: a place
// routed to its car park, and /transport
// fell back to Magic City whenever a caller forgot to say where to.
//
// The id is mapObjectKey()'s 'kind:id' (or a saved landmark's own id), which
// is exactly what resolveRouteEndpoint() reads back into coordinates. Nothing
// here invents a destination: a reference that cannot be resolved returns
// null, and the caller is expected to ask rather than guess.

// Everything the app can name a destination by. Each case is a reference the
// caller already holds — never a coordinate, so no screen can route
// somewhere the catalogs do not actually contain.
export type DestinationSource =
	| { from: 'parking'; parkingId: string | null | undefined }
	| { from: 'place'; placeId: string | null | undefined }
	// Already a map key ('place:coffee-lab'), from the map or the picker.
	| { from: 'mapObject'; key: string | null | undefined }

export function destinationIdFrom(source: DestinationSource): string | null {
	switch (source.from) {
		case 'parking':
			return source.parkingId && getParking(source.parkingId)
				? mapObjectKey({ kind: 'parking', id: source.parkingId })
				: null

		case 'place':
			return source.placeId && getPlace(source.placeId)
				? mapObjectKey({ kind: 'place', id: source.placeId })
				: null

		case 'mapObject':
			return source.key || null
	}
}

// --- The URL ------------------------------------------------------------
// One writer and one reader, so a link built on Home, on the map
// is the same link, and refreshing or sharing it restores the same trip.
//
// The spellings are the ones already in the app: ?parkingId= for a lot,
// ?target= for anything else, ?mode= for the transport mode. ?from= is the
// origin, which only travels when it is something other than the live GPS.

const PARKING_PREFIX = 'parking:'

export type RouteParams = {
	mode: TransportMode | null
	// null means "nowhere chosen yet" — a real state the route screen has to
	// handle by asking, not by picking somewhere.
	destinationId: string | null
	originId: string | null
}

type RouteHrefArgs = {
	destinationId?: string | null
	mode?: TransportMode | null
	originId?: string | null
}

function routeSearch({ destinationId, mode, originId }: RouteHrefArgs = {}) {
	const query = new URLSearchParams()

	if (mode) query.set('mode', mode)

	if (destinationId?.startsWith(PARKING_PREFIX)) {
		query.set('parkingId', destinationId.slice(PARKING_PREFIX.length))
	} else if (destinationId) {
		query.set('target', destinationId)
	}

	// 'me' is the default, so writing it would only make the link longer.
	if (originId && originId !== 'me') query.set('from', originId)

	return query.toString()
}

// «Yo‘nalish» links keep their historical /transport address — that route
// now forwards, query intact, to the map workspace.
export function routeHref(args: RouteHrefArgs = {}) {
	const search = routeSearch(args)
	return search ? `/transport?${search}` : '/transport'
}

// The map workspace's own address for the same trip, which it keeps in the
// address bar while a route is on screen.
export function mapHref(args: RouteHrefArgs = {}) {
	const search = routeSearch(args)
	return search ? `/map?${search}` : '/map'
}

export function readRouteParams(params: {
	get: (key: string) => string | null
}): RouteParams {
	const mode = params.get('mode')
	const target = params.get('target')
	const parkingId = params.get('parkingId')

	return {
		mode: isTransportMode(mode) ? mode : null,
		destinationId: target || (parkingId ? `${PARKING_PREFIX}${parkingId}` : null),
		originId: params.get('from'),
	}
}
