'use client'

import { MapPinOff } from 'lucide-react'
import Link from 'next/link'

import { availabilityBadge } from '@/components/map/explore-panel'
import { RouteStatus } from '@/components/transport/route-status'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { DestinationParking } from '@/lib/destination-parking'
import { formatDistance, formatUZS } from '@/lib/format'
import { reservationHref } from '@/lib/reservation'
import type { RealRoute } from '@/lib/routing'
import type { ActiveRoute } from '@/lib/transport-route'

type ShownStatus = Extract<
	ActiveRoute,
	{ status: 'loading' | 'unavailable' | 'needs-location' | 'real' }
>

// Car-route mode: where the route ends, what 2GIS says about it, and the
// parking you would leave the car in.
export function RoutePanel({
	destinationTitle,
	destinationAddress,
	destinationNeedsFix,
	route,
	onRetry,
	navigateHref,
	locating,
	onLocate,
	carRoutes,
	suggestions,
}: {
	destinationTitle: string
	destinationAddress: string
	destinationNeedsFix: boolean
	route: ActiveRoute | null
	onRetry: () => void
	navigateHref: string | null
	locating: boolean
	onLocate: () => void
	carRoutes?: { route: RealRoute; selectedIndex: number; onSelect: (index: number) => void }
	suggestions: DestinationParking[]
}) {
	const status: ShownStatus | null =
		route && route.status !== 'estimate' ? route : null

	return (
		<div className='space-y-4 pb-1'>
			<p className='text-[13.5px] text-ink-2'>
				{destinationTitle}
				{destinationAddress && <span className='text-ink-3'> · {destinationAddress}</span>}
			</p>

			{destinationNeedsFix ? (
				<div className='rounded-card bg-warn-soft p-4'>
					<p className='flex items-center gap-2 text-[14px] font-semibold text-warn'>
						<MapPinOff className='size-4' /> Joylashuvingiz aniqlanmagan
					</p>
					<Button
						variant='primary'
						className='mt-3'
						disabled={locating}
						onClick={onLocate}
					>
						Joylashuvni aniqlash
					</Button>
				</div>
			) : (
				status && (
					<RouteStatus
						mode='car'
						route={status}
						onRetry={onRetry}
						navigateHref={navigateHref}
						locating={locating}
						onLocate={onLocate}
						carRoutes={carRoutes}
					/>
				)
			)}

			{suggestions.length > 0 && (
				<section aria-label='Manzilga yaqin parkinglar' className='space-y-2'>
					<h3 className='text-[13px] font-semibold uppercase tracking-wide text-ink-3'>
						Manzilga yaqin parking
					</h3>
					<ul className='space-y-2'>
						{suggestions.map(suggestion => (
							<SuggestionRow key={suggestion.parking.id} suggestion={suggestion} />
						))}
					</ul>
				</section>
			)}
		</div>
	)
}

function SuggestionRow({ suggestion }: { suggestion: DestinationParking }) {
	const { parking, walkKm, walkMinutes, reservation } = suggestion
	const badge = availabilityBadge(parking)
	const full = parking.availableSpaces <= 0

	const action = reservation ? (
		<Link
			href={reservationHref(reservation)}
			className='inline-flex min-h-[44px] shrink-0 items-center rounded-button bg-accent-soft px-4 text-[14px] font-semibold text-accent'
		>
			Bronni ko‘rish
		</Link>
	) : full ? (
		<span className='inline-flex min-h-[44px] shrink-0 items-center rounded-button bg-surface-2 px-4 text-[14px] font-semibold text-ink-3'>
			Joy yo‘q
		</span>
	) : (
		<Link
			href={`/parking/${parking.id}`}
			className='inline-flex min-h-[44px] shrink-0 items-center rounded-button bg-accent px-4 text-[14px] font-semibold text-ink-inv shadow-[0_4px_12px_rgb(0_122_255/.25)] transition-transform duration-150 active:scale-[0.98]'
		>
			Band qilish
		</Link>
	)

	return (
		<li className='flex items-center gap-3 rounded-card border-[0.5px] border-hairline bg-surface p-3 shadow-card'>
			<div className='min-w-0 flex-1'>
				<p className='truncate text-[15px] font-semibold text-ink'>{parking.name}</p>
				<p className='mt-0.5 truncate text-[12.5px] text-ink-2 tabular'>
					{walkKm !== null && walkMinutes !== null
						? `${formatDistance(walkKm)} · ≈${walkMinutes} daq piyoda`
						: 'Manzil parkingi'}
					{` · ${formatUZS(parking.pricePerHour)}/soat`}
				</p>
				<Badge tone={badge.tone} className='mt-1.5 tabular'>
					{badge.label}
				</Badge>
			</div>
			{action}
		</li>
	)
}
