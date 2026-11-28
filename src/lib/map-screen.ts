import type { SheetDetent } from '@/lib/sheet-snap'
import type { Parking } from '@/lib/types'

// The /map screen is one workspace with four modes, each a different body in
// the same bottom sheet. Kept as a pure reducer so every transition — which
// the sheet's ✕, Escape and the map's own buttons all lean on — is testable.
//
//   explore  — nearby parking, filter chips (the resting state)
//   selected — one lot previewed, Apple-Maps style
//   route    — a car route to a destination plus the parking beside it
//   search   — typing a destination; remembers where ✕ returns to
export type MapMode = 'explore' | 'selected' | 'route' | 'search'
export type MapFilter = 'all' | 'free' | 'cheap'

export type MapScreenState = {
	mode: MapMode
	detent: SheetDetent
	selectedParkingId: string | null
	destinationId: string | null
	originId: string
	query: string
	filter: MapFilter
	// Where closing search goes back to.
	returnTo: Exclude<MapMode, 'search'>
}

export type MapAction =
	| { type: 'select-parking'; id: string }
	| { type: 'deselect' }
	| { type: 'open-route'; destinationId: string }
	| { type: 'clear-route' }
	| { type: 'open-search' }
	| { type: 'close-search' }
	| { type: 'set-query'; query: string }
	| { type: 'pick-destination'; destinationId: string }
	| { type: 'set-detent'; detent: SheetDetent }
	| { type: 'set-filter'; filter: MapFilter }

export function initialMapState({
	destinationId = null,
	originId = 'me',
}: { destinationId?: string | null; originId?: string | null } = {}): MapScreenState {
	return {
		mode: destinationId ? 'route' : 'explore',
		detent: destinationId ? 'half' : 'peek',
		selectedParkingId: null,
		destinationId,
		originId: originId || 'me',
		query: '',
		filter: 'all',
		returnTo: 'explore',
	}
}

const PARKING_PREFIX = 'parking:'

export function mapReducer(state: MapScreenState, action: MapAction): MapScreenState {
	switch (action.type) {
		case 'select-parking':
			return {
				...state,
				mode: 'selected',
				detent: 'half',
				selectedParkingId: action.id,
				destinationId: null,
				query: '',
				returnTo: 'explore',
			}

		case 'deselect':
			return {
				...state,
				mode: 'explore',
				detent: state.detent === 'full' ? 'half' : state.detent,
				selectedParkingId: null,
				destinationId: null,
				returnTo: 'explore',
			}

		case 'open-route':
			return {
				...state,
				mode: 'route',
				detent: 'half',
				destinationId: action.destinationId,
				// «Marshrut» from a previewed lot goes back to that preview.
				returnTo: state.mode === 'selected' ? 'selected' : 'explore',
				query: '',
			}

		case 'clear-route': {
			const back =
				state.returnTo === 'selected' && state.selectedParkingId ? 'selected' : 'explore'
			return {
				...state,
				mode: back,
				detent: 'half',
				destinationId: null,
				originId: 'me',
				selectedParkingId: back === 'selected' ? state.selectedParkingId : null,
				returnTo: 'explore',
			}
		}

		case 'open-search':
			if (state.mode === 'search') return state
			return {
				...state,
				mode: 'search',
				detent: 'full',
				returnTo: state.mode,
			}

		case 'close-search':
			if (state.mode !== 'search') return state
			return { ...state, mode: state.returnTo, detent: 'half', query: '' }

		case 'set-query':
			return { ...state, query: action.query }

		case 'pick-destination':
			return {
				...state,
				mode: 'route',
				detent: 'half',
				destinationId: action.destinationId,
				selectedParkingId: action.destinationId.startsWith(PARKING_PREFIX)
					? action.destinationId.slice(PARKING_PREFIX.length)
					: null,
				originId: 'me',
				query: '',
				returnTo: 'explore',
			}

		case 'set-detent':
			return { ...state, detent: action.detent }

		case 'set-filter':
			return { ...state, filter: action.filter }
	}
}

// Quick-filter chips over the live catalog. «Arzon» is the cheaper half of
// whatever is on offer, so it stays meaningful whatever the tariffs are.
export function applyParkingFilter<T extends Pick<Parking, 'availableSpaces' | 'pricePerHour'>>(
	parkings: readonly T[],
	filter: MapFilter,
): T[] {
	if (filter === 'free') return parkings.filter(parking => parking.availableSpaces > 0)
	if (filter === 'cheap') {
		if (parkings.length === 0) return []
		const prices = parkings.map(parking => parking.pricePerHour).sort((a, b) => a - b)
		const median = prices[Math.floor((prices.length - 1) / 2)]
		return parkings.filter(parking => parking.pricePerHour <= median)
	}
	return [...parkings]
}
