'use client'

import { MapPin, Navigation } from 'lucide-react'
import Link from 'next/link'

import { availabilityBadge } from '@/components/map/explore-panel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDistance, formatUZS } from '@/lib/format'
import { reservationHref } from '@/lib/reservation'
import type { Parking, Reservation } from '@/lib/types'

// Apple Maps-style preview of the chosen lot: what it is, what it costs, how
// many bays are free, and the two things you do next.
export function SelectedParkingPanel({
	parking,
	distanceKm,
	reservation,
	onRoute,
}: {
	parking: Parking
	distanceKm: number | null
	// A live booking the customer already holds here: open it instead of
	// booking the same lot twice.
	reservation?: Reservation
	onRoute: () => void
}) {
	const badge = availabilityBadge(parking)

	return (
		<div className='space-y-4 pb-1'>
			<div className='space-y-1.5'>
				<p className='flex items-start gap-1.5 text-[13px] leading-[1.35] text-ink-2'>
					<MapPin className='mt-0.5 size-4 shrink-0' />
					<span className='min-w-0'>{parking.address}</span>
				</p>
				<div className='flex flex-wrap items-center gap-x-3 gap-y-1.5'>
					<span className='text-[15px] leading-[1.3] font-semibold text-ink tabular'>
						{formatUZS(parking.pricePerHour)}/soat
					</span>
					<Badge tone={badge.tone} className='tabular'>
						{badge.label}
					</Badge>
					{distanceKm !== null && (
						<span className='text-[13px] leading-[1.35] text-ink-2 tabular'>
							{formatDistance(distanceKm)}
						</span>
					)}
				</div>
				<p className='text-[13px] leading-[1.35] text-ink-3 tabular'>
					Jami {parking.totalSpaces} joy · {parking.workingHours}
				</p>
			</div>

			<div className='grid grid-cols-2 gap-2.5'>
				<Button variant='secondary' size='lg' block onClick={onRoute}>
					<Navigation className='size-[18px] shrink-0' strokeWidth={1.9} /> Marshrut
				</Button>
				<Link
					href={reservation ? reservationHref(reservation) : `/parking/${parking.id}`}
					className='inline-flex h-[52px] min-h-[44px] items-center justify-center gap-2 rounded-button bg-accent px-6 text-[15px] font-semibold text-ink-inv shadow-[0_4px_12px_rgb(0_122_255/.25)] transition-transform duration-150 active:scale-[0.98]'
				>
					{reservation ? 'Bronni ko‘rish' : 'Band qilish'}
				</Link>
			</div>
		</div>
	)
}
