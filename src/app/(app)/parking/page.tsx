'use client'

import {
	ArrowUpDown,
	CircleParking,
	LocateFixed,
	MapPin,
	SlidersHorizontal,
	Tag,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import { ParkingMap } from '@/components/map/parking-map'
import { SelectedParkingCard } from '@/components/map/selected-parking-card'
import { ActiveBookingBanner } from '@/components/parking/active-booking-banner'
import { OccupancyForecastCard } from '@/components/parking/occupancy-forecast-card'
import { ParkingBookingSheet } from '@/components/parking/parking-booking-sheet'
import { ParkingCard } from '@/components/parking/parking-card'
import { ParkingFiltersSheet } from '@/components/parking/parking-filters-sheet'
import { AppBar } from '@/components/ui/app-bar'
import { BottomSheet } from '@/components/ui/bottom-sheet'
import { Button } from '@/components/ui/button'
import { Badge, type BadgeTone } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Chip } from '@/components/ui/chip'
import { EmptyState } from '@/components/ui/empty-state'
import { HorizontalRail } from '@/components/ui/horizontal-rail'
import { IconButton } from '@/components/ui/icon-button'
import { SearchField } from '@/components/ui/search-field'
import { SectionHeader } from '@/components/ui/section-header'
import { Toast } from '@/components/ui/toast'
import { useApp } from '@/context/app-context'
import { PARKINGS } from '@/data/parkings'
import { useDirections } from '@/hooks/use-directions'
import { useToast } from '@/hooks/use-toast'
import {
	LOAD_BANDS,
	PARKING_CHIPS,
	PARKING_SORTS,
	useParkingFilters,
} from '@/hooks/use-parking-filters'
import { cn } from '@/lib/cn'
import { liveAvailabilityAll } from '@/lib/live-availability'
import { useRefreshSignal } from '@/components/ui/pull-to-refresh'
import { LocationNotice } from '@/components/location/location-notice'
import { useLocation } from '@/context/location-context'
import { FALLBACK_CENTRE } from '@/lib/location'
import { bookingRows, type BookingRowStatus } from '@/lib/bookings'
import { isLiveReservation } from '@/lib/reservation'

const BOOKING_TONE: Record<BookingRowStatus, BadgeTone> = {
	active: 'brand',
	upcoming: 'info',
	done: 'ok',
	cancelled: 'gray',
}

export default function ParkingListPage() {
	const router = useRouter()
	const toast = useToast<string>()
	const directions = useDirections()
	const { reservations } = useApp()
	// Shared with every screen; opening this one requests nothing.
	const { position, status, requestLocation } = useLocation()

	const [sortOpen, setSortOpen] = useState(false)
	const [filtersOpen, setFiltersOpen] = useState(false)
	const [bookingParkingId, setBookingParkingId] = useState<string | null>(null)
	const [forecastId, setForecastId] = useState(PARKINGS[1]?.id ?? PARKINGS[0].id)
	const [selectedId, setSelectedId] = useState<string | null>(null)
	const [locateRevision, setLocateRevision] = useState(0)

	// Pull-to-refresh moves these numbers. The jitter is a pure function of
	// (id, tick), so a re-render never changes them — only an actual pull does.
	const { tick } = useRefreshSignal()
	const parkings = useMemo(() => liveAvailabilityAll(PARKINGS, tick), [tick])

	// Without a fix the list is still ordered, from the city centre, but no
	// distance is printed and nothing claims to be near the customer.
	const filters = useParkingFilters(parkings, position ?? FALLBACK_CENTRE)
	const { results } = filters

	// The one booking worth pinning: whichever is live, or next to start.
	const activeReservation = useMemo(
		() =>
			reservations
				.filter(isLiveReservation)
				.sort((a, b) => (a.status === 'active' ? -1 : b.status === 'active' ? 1 : 0))[0],
		[reservations],
	)

	// «Bronlarim»: every reservation, live ones first. This is the only list of
	// them, so it is also the way back to a past booking's receipt.
	const myBookings = useMemo(() => bookingRows({ reservations }), [reservations])

	// Only ever a parking the filters actually left on screen. Reading it back
	// out of `results` is what stops a pin selected before a filter changed
	// from carrying a stale card — and from offering «Band qilish» for a lot
	// that is no longer among the results the customer is looking at.
	const selectedParking = useMemo(
		() => results.find(item => item.parking.id === selectedId)?.parking,
		[results, selectedId],
	)

	// Map → list. Tapping a marker should not leave the customer scrolling the
	// list to find what they just pressed; the card it corresponds to comes to
	// them. Selecting from the list already has the parking on screen, so that
	// direction deliberately does not scroll.
	function selectFromMap(parkingId: string) {
		setSelectedId(parkingId)
		window.setTimeout(() => {
			document
				.getElementById(`parking-row-${parkingId}`)
				?.scrollIntoView({ behavior: 'smooth', block: 'center' })
		}, 60)
	}

	const forecastParking =
		PARKINGS.find(parking => parking.id === forecastId) ?? PARKINGS[0]
	const sortLabel =
		PARKING_SORTS.find(option => option.id === filters.sort)?.label ?? ''

	return (
		<div className='-mx-5 -mt-6 min-h-[calc(100dvh-var(--spacing-nav))] bg-canvas pb-28 pt-5'>
			<div className='mx-auto w-full max-w-md space-y-4'>
				<div className='px-4'>
					<AppBar
						title='Parkinglar'
						subtitle='Joy toping va band qiling'
						onBack={() => router.back()}
						action={
							<IconButton
								label='Filtrlar'
								badge={filters.activeCount}
								onClick={() => setFiltersOpen(true)}
							>
								<SlidersHorizontal className='size-[18px]' />
							</IconButton>
						}
					/>
				</div>

				<div className='px-4'>
					<SearchField
						value={filters.query}
						onValueChange={filters.setQuery}
						placeholder='Parking nomi yoki manzil…'
						aria-label='Parking qidirish'
					/>
				</div>

				<div className='px-4'>
					<div className='relative overflow-hidden rounded-card-lg shadow-card'>
						<ParkingMap
							parkings={results.map(item => item.parking)}
							userLocation={position ?? undefined}
							locateRevision={locateRevision}
							selectedParkingId={selectedParking?.id}
							onSelect={selectFromMap}
							showPrices={filters.showPrices}
							className='h-[246px]'
						/>

						<div className='pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-2'>
							<IconButton
								label='Joylashuvimni topish'
								onClick={() => {
									setLocateRevision(current => current + 1)
									requestLocation()
								}}
								className='pointer-events-auto'
							>
								<LocateFixed
									className={cn(
										'size-[18px] text-ink-2',
										status === 'loading' && 'citygo-refresh-spinner is-refreshing',
									)}
								/>
							</IconButton>
							<IconButton
								label='Narxlarni ko‘rsatish'
								onClick={() => filters.setShowPrices(!filters.showPrices)}
								className={cn(
									'pointer-events-auto',
									filters.showPrices && 'bg-brand text-white',
								)}
							>
								<Tag className='size-[18px]' />
							</IconButton>
						</div>

						{/* Over the map rather than under it: the answer to "which
						    pin is that" belongs where the customer is looking, and
						    an overlay keeps the list below exactly as it was. It
						    covers the lower strip only, so the map stays pannable. */}
						{selectedParking && (
							<SelectedParkingCard
								parking={selectedParking}
								onClose={() => setSelectedId(null)}
								onBook={() => setBookingParkingId(selectedParking.id)}
								className='absolute inset-x-2.5 bottom-2.5'
							/>
						)}

						{results.length === 0 && (
							<div className='absolute inset-0 grid place-items-center bg-white/85 px-6 text-center'>
								<div>
									<p className='text-[14px] font-bold text-ink'>
										Hech narsa topilmadi
									</p>
									<Button
										size='sm'
										variant='primary'
										className='mt-3'
										onClick={filters.reset}
									>
										Filtrlarni tozalash
									</Button>
								</div>
							</div>
						)}
					</div>
				</div>

				<LocationNotice className='mx-4' />

				<HorizontalRail className='gap-2 px-4'>
					{PARKING_CHIPS.map(chip => (
						<Chip
							key={chip.id}
							active={filters.chip === chip.id}
							onClick={() =>
								filters.setChip(filters.chip === chip.id ? 'all' : chip.id)
							}
						>
							{chip.label}
						</Chip>
					))}
				</HorizontalRail>

				{/* The occupancy band, off the map and onto the list — it is the
				    strongest filter here and belongs where the results are. */}
				<HorizontalRail className='gap-2 px-4'>
					{LOAD_BANDS.map(item => (
						<Chip
							key={item.id}
							active={filters.band === item.id}
							onClick={() =>
								filters.setBand(filters.band === item.id ? 'all' : item.id)
							}
						>
							<i className={cn('size-2 rounded-full', item.tone)} />
							{item.label}
						</Chip>
					))}
				</HorizontalRail>

				{activeReservation && (
					<div className='px-4'>
						<ActiveBookingBanner
							reservation={activeReservation}
							onNotify={toast.show}
						/>
					</div>
				)}

				<div className='px-4'>
					<SectionHeader
						title={position ? 'Yaqin parkinglar' : 'Parkinglar'}
						count={results.length}
						action={
							<span className='flex items-center gap-1'>
								<ArrowUpDown className='size-3.5' /> {sortLabel}
							</span>
						}
						onAction={() => setSortOpen(true)}
					/>
				</div>

				<div className='space-y-3 px-4'>
					{results.length ? (
						results.map(({ parking, km }) => (
							// The scroll target for a marker tap, and the other half of
							// «which one did I pick» — the map highlights the pin, the
							// list highlights the row.
							<div key={parking.id} id={`parking-row-${parking.id}`} className='scroll-mt-4'>
								<ParkingCard
									parking={parking}
									distance={position ? km : null}
									selected={parking.id === selectedParking?.id}
									onOpen={() => router.push(`/parking/${parking.id}`)}
									onDirections={() =>
										directions.open({ from: 'parking', parkingId: parking.id })
									}
									onBook={() => setBookingParkingId(parking.id)}
								/>
							</div>
						))
					) : (
						<EmptyState
							icon={CircleParking}
							title='Parking topilmadi'
							text='Filtrlarni yumshatib ko‘ring yoki boshqa manzilni qidiring.'
							href='/map'
							action='Bosh sahifa'
						/>
					)}
				</div>

				{/* the reference design's «Показать все на карте» — the list's way into the
				    full map screen. */}
				<div className='px-4'>
					<Button variant='primary' block onClick={() => router.push('/map')}>
						<MapPin className='size-[18px]' /> Hammasini xaritada ko‘rish
					</Button>
				</div>

				{myBookings.length > 0 && (
					<div className='space-y-3 px-4 pt-1'>
						<SectionHeader title='Bronlarim' count={myBookings.length} />
						{myBookings.map(row => (
							<Link key={row.id} href={row.href} className='block'>
								<Card>
									<div className='flex items-center justify-between gap-2'>
										<p className='truncate text-[14px] font-extrabold text-ink'>{row.title}</p>
										<Badge tone={BOOKING_TONE[row.status]}>{row.statusLabel}</Badge>
									</div>
									<p className='mt-1 text-[12px] text-ink-3'>{row.whenLabel} · {row.subtitle}</p>
									<p className='mt-1 flex justify-between text-[12px] text-ink-3'>
										<span className='font-mono'>{row.codeLabel}: {row.code}</span>
										<span className='font-bold text-ink'>{row.amountLabel}</span>
									</p>
								</Card>
							</Link>
						))}
					</div>
				)}

				<div className='px-4 pt-1'>
					<OccupancyForecastCard
						parkings={PARKINGS}
						selected={forecastParking}
						onSelect={setForecastId}
						onBook={setBookingParkingId}
					/>
				</div>
			</div>

			{sortOpen && (
				<BottomSheet title='Saralash' onClose={() => setSortOpen(false)}>
					<Card variant='bare'>
						{PARKING_SORTS.map((option, index) => (
							<button
								key={option.id}
								type='button'
								onClick={() => {
									filters.setSort(option.id)
									setSortOpen(false)
								}}
								className={cn(
									'flex w-full items-center justify-between px-3.5 py-3.5 text-left text-[14px]',
									index > 0 && 'border-t border-line',
									filters.sort === option.id
										? 'font-bold text-brand'
										: 'text-ink-2',
								)}
							>
								{option.label}
								{filters.sort === option.id && <span>✓</span>}
							</button>
						))}
					</Card>
				</BottomSheet>
			)}

			{filtersOpen && (
				<ParkingFiltersSheet
					advanced={filters.advanced}
					onChange={filters.setAdvanced}
					onReset={filters.reset}
					resultCount={results.length}
					onClose={() => setFiltersOpen(false)}
				/>
			)}

			<ParkingBookingSheet
				parkingId={bookingParkingId}
				onClose={() => setBookingParkingId(null)}
				onNotify={toast.show}
			/>

			<Toast open={toast.open} message={toast.payload ?? ''} />
		</div>
	)
}
