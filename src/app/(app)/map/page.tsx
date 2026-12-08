'use client'

import { LocateFixed, MapPin, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import {
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
} from 'react'

import { CityMap, type CityMapHandle } from '@/components/map/city-map'
import { ExplorePanel, type NearbyParking } from '@/components/map/explore-panel'
import { MapTopOverlay } from '@/components/map/map-top-overlay'
import { RoutePanel } from '@/components/map/route-panel'
import { SearchPanel } from '@/components/map/search-panel'
import { SelectedParkingPanel } from '@/components/map/selected-parking-panel'
import { BottomSheet } from '@/components/ui/bottom-sheet'
import { Button } from '@/components/ui/button'
import { LoadingScreen } from '@/components/ui/loading-screen'
import { useRefreshSignal } from '@/components/ui/pull-to-refresh'
import { useApp } from '@/context/app-context'
import { useLocation } from '@/context/location-context'
import { getParking, PARKINGS } from '@/data/parkings'
import { useCarRoute } from '@/hooks/use-car-route'
import { cn } from '@/lib/cn'
import { distanceKm } from '@/lib/geo'
import { liveAvailabilityAll } from '@/lib/live-availability'
import { currentLocationLabel, distanceFromUser, FALLBACK_CENTRE } from '@/lib/location'
import {
	applyParkingFilter,
	initialMapState,
	mapReducer,
	type MapScreenState,
} from '@/lib/map-screen'
import { buildMapObjects, mapObjectKey, type MapObject } from '@/lib/map-objects'
import { mapHref, readRouteParams } from '@/lib/navigation'
import { findLiveReservationForParking, isLiveReservation } from '@/lib/reservation'
import type { SheetDetent } from '@/lib/sheet-snap'
import {
	openTransportSession,
	recordTransportSync,
	transportSessionFor,
} from '@/lib/transport-session'

// The one map-first workspace: parking pins, a search bar, a live booking
// pill and a draggable sheet whose body is the current mode (see
// lib/map-screen.ts). /home and /transport forward here.
export default function MapPage() {
	return (
		<Suspense fallback={<LoadingScreen />}>
			<MapSession />
		</Suspense>
	)
}

// Remounts the workspace only when somebody else changes the query — a link,
// a back/forward step — never for the address-bar sync it does itself
// (see lib/transport-session.ts).
function MapSession() {
	const query = useSearchParams().toString()
	const [session, setSession] = useState(() => openTransportSession(query))
	const current = transportSessionFor(session, query)
	// Adjusting state while rendering: the new key applies in this same pass.
	if (current !== session) setSession(current)
	const recordSync = useCallback(
		(next: string) => setSession(value => recordTransportSync(value, next)),
		[],
	)
	return <MapWorkspace key={current.key} onUrlSync={recordSync} />
}

const NEARBY_LIMIT = 12
// Room the map's camera keeps clear under the sheet and the dock: the detent's
// own height plus the dock's clearance. `full` hides the map anyway, so it
// frames like `half` and the camera does not jump while the sheet grows.
const PEEK_PX = 148
const HALF_VH = 0.48
const DOCK_PX = 96

function MapWorkspace({ onUrlSync }: { onUrlSync: (query: string) => void }) {
	const searchParams = useSearchParams()
	const { reservations } = useApp()
	const location = useLocation()
	const { position, status, requestLocation } = location
	const { tick } = useRefreshSignal()
	const mapHandle = useRef<CityMapHandle>(null)
	const [locateRevision, setLocateRevision] = useState(0)

	const [state, dispatch] = useReducer(
		mapReducer,
		undefined,
		(): MapScreenState => {
			const requested = readRouteParams(searchParams)
			return initialMapState({
				destinationId: requested.destinationId,
				originId: requested.originId,
			})
		},
	)

	const [viewportHeight, setViewportHeight] = useState(800)
	useEffect(() => {
		const update = () => setViewportHeight(window.innerHeight)
		update()
		window.addEventListener('resize', update)
		return () => window.removeEventListener('resize', update)
	}, [])
	const bottomPadding =
		(state.detent === 'peek' ? PEEK_PX : Math.round(viewportHeight * HALF_VH)) + DOCK_PX

	// ── Data ────────────────────────────────────────────────────────────
	const parkings = useMemo(() => liveAvailabilityAll(PARKINGS, tick), [tick])
	const filtered = useMemo(
		() => applyParkingFilter(parkings, state.filter),
		[parkings, state.filter],
	)

	// Ordered from the city centre until there is a fix, but a distance is
	// only printed when it is from the customer.
	const nearby: NearbyParking[] = useMemo(
		() =>
			filtered
				.map(parking => ({
					parking,
					rank: distanceKm(position ?? FALLBACK_CENTRE, parking),
					distanceKm: distanceFromUser(position, parking),
				}))
				.sort((a, b) => a.rank - b.rank)
				.slice(0, NEARBY_LIMIT),
		[filtered, position],
	)

	const car = useCarRoute({
		destinationId: state.mode === 'route' || state.mode === 'search' ? state.destinationId : null,
		originId: state.originId,
		reservations,
	})
	const routing = state.mode === 'route' && car.destination !== null

	const objects = useMemo(() => {
		const pins = buildMapObjects({
			parkings: filtered,
			category: 'parking',
			origin: position ?? undefined,
		})
		const destination = car.destination
		// A destination that is not itself a lot still needs a pin to end on.
		if (!routing || !destination || destination.kind === 'parking') return pins
		const marker: MapObject = {
			kind: 'place',
			id: destination.id,
			title: destination.title,
			subtitle: 'Manzil',
			address: destination.address,
			meta: destination.address,
			tag: null,
			lat: destination.lat,
			lng: destination.lng,
			distanceKm: 0,
			icon: MapPin,
			color: '#007aff',
			symbol: 'place',
			href: '/map',
			parkingId: destination.parkingId,
		}
		return [...pins, marker]
	}, [filtered, position, routing, car.destination])

	const selectedParking = state.selectedParkingId
		? parkings.find(parking => parking.id === state.selectedParkingId)
		: undefined

	// Without a lot there is nothing to preview; a stale id (a lot that has
	// left the catalog) is dropped rather than shown empty.
	useEffect(() => {
		if (state.mode === 'selected' && !selectedParking) dispatch({ type: 'deselect' })
	}, [state.mode, selectedParking])

	// A route whose destination no longer resolves is "nowhere chosen".
	useEffect(() => {
		if (state.mode === 'route' && !car.destination) dispatch({ type: 'clear-route' })
	}, [state.mode, car.destination])

	// Keep the address bar on the trip actually shown, so a refresh or a
	// shared link reproduces it. replaceState, announced to the session first,
	// so the query it writes reads back as this view's own (no remount).
	useEffect(() => {
		const href = state.destinationId
			? mapHref({ destinationId: state.destinationId, originId: state.originId })
			: '/map'
		if (window.location.pathname + window.location.search === href) return
		onUrlSync(new URL(href, window.location.origin).searchParams.toString())
		window.history.replaceState(null, '', href)
	}, [state.destinationId, state.originId, onUrlSync])

	const activeReservation = reservations.find(isLiveReservation)

	// ── Sheet ───────────────────────────────────────────────────────────
	function closeSheet() {
		if (state.mode === 'search') return dispatch({ type: 'close-search' })
		if (state.mode === 'selected') return dispatch({ type: 'deselect' })
		if (state.mode === 'route') return dispatch({ type: 'clear-route' })
		// Explore is the resting state: Escape / a scrim tap only lowers it.
		if (state.detent === 'full') dispatch({ type: 'set-detent', detent: 'half' })
	}

	const setDetent = (detent: SheetDetent) => dispatch({ type: 'set-detent', detent })

	let title = 'Yaqin parkinglar'
	if (state.mode === 'search') title = 'Qidiruv'
	else if (state.mode === 'selected' && selectedParking) title = selectedParking.name
	else if (routing) {
		if (car.figures) {
			title = `${car.figures.minutes} daq · ${car.figures.distanceKm.toFixed(1)} km`
		} else if (car.activeRoute?.status === 'loading') {
			title = 'Marshrut hisoblanmoqda…'
		} else {
			title = car.destination?.title ?? 'Marshrut'
		}
	}

	function locate() {
		requestLocation()
		setLocateRevision(value => value + 1)
	}

	const controls = (
		<>
			<Button
				variant='glass'
				radius={999}
				aria-label='Joylashuvim'
				className='size-11 shrink-0 px-0 shadow-float'
				onClick={locate}
			>
				<LocateFixed
					strokeWidth={1.75}
					className={cn(
						'size-5 shrink-0 text-accent',
						status === 'loading' && 'citygo-refresh-spinner is-refreshing',
					)}
				/>
			</Button>
			{routing && (
				<Button
					variant='glass'
					radius={999}
					aria-label='Marshrutni tozalash'
					className='size-11 shrink-0 px-0 shadow-float'
					onClick={() => dispatch({ type: 'clear-route' })}
				>
					<X className='size-5 shrink-0 text-ink-2' strokeWidth={1.75} />
				</Button>
			)}
		</>
	)

	return (
		<>
			<div className='fixed inset-0 z-30 mx-auto h-dvh w-full max-w-md overflow-hidden bg-canvas'>
				<CityMap
					objects={objects}
					selectedKey={
						state.mode === 'selected' && state.selectedParkingId
							? mapObjectKey({ kind: 'parking', id: state.selectedParkingId })
							: null
					}
					onSelect={object => {
						if (object.kind === 'parking') dispatch({ type: 'select-parking', id: object.id })
					}}
					userLocation={position ?? undefined}
					handleRef={mapHandle}
					frame={routing ? car.frame : undefined}
					lines={routing ? car.lines : undefined}
					viewportKey='parking'
					locateRevision={locateRevision}
					bottomPadding={bottomPadding}
					pinStyle='pill'
					className='size-full'
				/>

				<MapTopOverlay
					searching={state.mode === 'search'}
					query={state.query}
					onQueryChange={query => dispatch({ type: 'set-query', query })}
					onOpenSearch={() => dispatch({ type: 'open-search' })}
					onCloseSearch={() => dispatch({ type: 'close-search' })}
					reservation={activeReservation}
					parkingName={
						activeReservation ? getParking(activeReservation.parkingId)?.name : undefined
					}
				/>
			</div>

			<BottomSheet
				title={title}
				detent={state.detent}
				onDetentChange={setDetent}
				onClose={closeSheet}
				hideClose={state.mode === 'explore'}
				bottomOffset='var(--dock-clearance)'
				floating={controls}
				// The map stays live behind the sheet in every detent, and the
				// search field above it has to stay reachable in `full`.
				interactiveBackdrop
			>
				{state.mode === 'explore' && (
					<ExplorePanel
						items={nearby}
						filter={state.filter}
						onFilter={filter => dispatch({ type: 'set-filter', filter })}
						selectedId={state.selectedParkingId}
						onSelect={id => dispatch({ type: 'select-parking', id })}
						peeking={state.detent === 'peek'}
						onExpand={() => setDetent('half')}
					/>
				)}

				{state.mode === 'selected' && selectedParking && (
					<SelectedParkingPanel
						parking={selectedParking}
						distanceKm={distanceFromUser(position, selectedParking)}
						reservation={findLiveReservationForParking(reservations, selectedParking.id)}
						onRoute={() =>
							dispatch({ type: 'open-route', destinationId: `parking:${selectedParking.id}` })
						}
					/>
				)}

				{state.mode === 'route' && car.destination && (
					<RoutePanel
						destinationTitle={car.destination.title}
						destinationAddress={car.destination.address}
						destinationNeedsFix={car.destinationNeedsFix}
						route={car.activeRoute}
						onRetry={car.retry}
						navigateHref={car.navigateHref}
						locating={car.locating}
						onLocate={() => {
							car.requestLocation()
							setLocateRevision(value => value + 1)
						}}
						carRoutes={car.carRoutes}
						suggestions={car.suggestions}
					/>
				)}

				{state.mode === 'search' && (
					<SearchPanel
						query={state.query}
						currentLocationLabel={currentLocationLabel(location)}
						onPick={id => dispatch({ type: 'pick-destination', destinationId: id })}
						onClearQuery={() => dispatch({ type: 'set-query', query: '' })}
					/>
				)}
			</BottomSheet>
		</>
	)
}
