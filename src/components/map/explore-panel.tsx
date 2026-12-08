'use client'

import { ArrowUp, CircleParking, SlidersHorizontal } from 'lucide-react'

import { Badge, type BadgeTone } from '@/components/ui/badge'
import { Chip } from '@/components/ui/chip'
import { EmptyState } from '@/components/ui/empty-state'
import { parkingAvailability } from '@/lib/availability'
import { formatDistance, formatUZS } from '@/lib/format'
import type { MapFilter } from '@/lib/map-screen'
import type { Parking } from '@/lib/types'

const FILTERS: { id: MapFilter; label: string }[] = [
	{ id: 'all', label: 'Barchasi' },
	{ id: 'free', label: 'Bo‘sh joy bor' },
	{ id: 'cheap', label: 'Arzon' },
]

export function availabilityBadge(parking: Parking): { tone: BadgeTone; label: string } {
	const { full, percent } = parkingAvailability(parking)
	if (full) return { tone: 'bad', label: 'To‘la' }
	return {
		tone: percent >= 30 ? 'ok' : percent >= 15 ? 'warn' : 'bad',
		label: `${parking.availableSpaces} joy bo‘sh`,
	}
}

export type NearbyParking = { parking: Parking; distanceKm: number | null }

// The map's resting state: quick filters and a compact list of what is near.
// Rows are plain surfaces — glass is reserved for the floating map chrome.
export function ExplorePanel({
	items,
	filter,
	onFilter,
	selectedId,
	onSelect,
	peeking = false,
	onExpand,
}: {
	items: NearbyParking[]
	filter: MapFilter
	onFilter: (filter: MapFilter) => void
	selectedId: string | null
	onSelect: (id: string) => void
	peeking?: boolean
	onExpand?: () => void
}) {
	return (
		<div className={peeking ? 'space-y-2' : 'space-y-3 pb-1'}>
			<div
				role='group'
				aria-label='Filtr'
				className='-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none [&::-webkit-scrollbar]:hidden'
			>
				{FILTERS.map(item => (
					<Chip
						key={item.id}
						active={filter === item.id}
						aria-pressed={filter === item.id}
						onClick={() => onFilter(item.id)}
					>
						{item.label}
					</Chip>
				))}
			</div>

			{peeking ? (
				<button
					type='button'
					onClick={onExpand}
					className='flex min-h-[36px] w-full items-center justify-between rounded-card border-[0.5px] border-hairline bg-surface px-3.5 py-1.5 text-left text-[13px] font-medium text-ink-2'
				>
					<span className='min-w-0 truncate tabular'>
						{items.length === 0
							? 'Bu filtr bo‘yicha parking topilmadi'
							: `Yaqin parkinglar · ${items.length} ta`}
					</span>
					<span className='inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-accent'>
						<span>Ro‘yxat</span>
						<ArrowUp aria-hidden='true' className='size-3.5 shrink-0' strokeWidth={1.9} />
					</span>
				</button>
			) : items.length === 0 ? (
				<EmptyState
					compact
					icon={SlidersHorizontal}
					title='Parking topilmadi'
					text='Tanlangan filtr bo‘yicha mos parking yo‘q.'
					onAction={() => onFilter('all')}
					action='Filtrni tozalash'
				/>
			) : (
				<ul className='space-y-2'>
					{items.map(({ parking, distanceKm }) => {
						const badge = availabilityBadge(parking)
						return (
							<li key={parking.id}>
								<button
									type='button'
									data-selected={parking.id === selectedId}
									onClick={() => onSelect(parking.id)}
									className='flex min-h-[44px] w-full items-center gap-3 rounded-card border-[0.5px] border-hairline bg-surface p-4 text-left shadow-card transition-transform duration-150 active:scale-[0.99]'
								>
									<span className='grid size-10 shrink-0 place-items-center rounded-control bg-accent-soft text-accent'>
										<CircleParking className='size-5' />
									</span>
									<span className='min-w-0 flex-1'>
										<span className='block truncate text-[15px] leading-[1.3] font-semibold text-ink'>
											{parking.name}
										</span>
										<span className='mt-0.5 block truncate text-[13px] leading-[1.35] text-ink-2 tabular'>
											{formatUZS(parking.pricePerHour)}/soat
											{distanceKm !== null && ` · ${formatDistance(distanceKm)}`}
										</span>
									</span>
									<Badge tone={badge.tone} className='shrink-0 tabular'>
										{badge.label}
									</Badge>
								</button>
							</li>
						)
					})}
				</ul>
			)}
		</div>
	)
}
