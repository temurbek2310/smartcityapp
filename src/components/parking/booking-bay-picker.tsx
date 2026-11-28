'use client'

import { useState } from 'react'

import { BayGrid } from '@/components/parking/bay-grid'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { BAY_STATES, bayMap } from '@/lib/bay-map'
import { cn } from '@/lib/cn'
import type { Parking } from '@/lib/types'

// The bay row of the booking form. A bay is always already chosen (the first
// free one), so booking is one tap; the floor plan is behind «Boshqasini
// tanlash» for the customer who cares which space they get.
export function BookingBayPicker({
	parking,
	level,
	bay,
	heldBay,
	disabled = false,
	onLevelChange,
	onPick,
}: {
	parking: Parking
	level: number
	// The bay that will actually be booked, or '' when the level has none free.
	bay: string
	heldBay: string | null
	disabled?: boolean
	onLevelChange: (level: number) => void
	onPick: (bay: string) => void
}) {
	const [open, setOpen] = useState(false)

	const state = bayMap(parking, level, heldBay).bays.find(item => item.id === bay)?.state
	const zone =
		state === 'ev' || state === 'accessible' ? BAY_STATES[state].label : null

	return (
		<div>
			<div className='flex items-center gap-3'>
				<div
					className={cn(
						'grid h-14 w-[84px] shrink-0 place-items-center rounded-control',
						bay ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-ink-3',
					)}
				>
					<span className='font-mono text-[20px] font-bold tabular'>
						{bay || '—'}
					</span>
				</div>

				<div className='min-w-0 flex-1'>
					<p className='text-[15px] font-semibold text-ink'>
						{bay ? `${level}-daraja` : 'Bo‘sh joy yo‘q'}
					</p>
					<p className='mt-0.5 text-[13px] text-ink-2'>
						{bay
							? (zone ?? 'Siz uchun avtomatik tanlandi')
							: parking.levels > 1
								? 'Boshqa darajani tanlang'
								: 'Hozir band'}
					</p>
				</div>

				<Button
					variant='secondary'
					size='sm'
					disabled={disabled}
					aria-expanded={open}
					onClick={() => setOpen(current => !current)}
				>
					{open ? 'Yopish' : 'O‘zgartirish'}
				</Button>
			</div>

			{open && (
				<div className='mt-4 border-t-[0.5px] border-hairline pt-4'>
					{parking.levels > 1 && (
						<div className='mb-3 flex items-center gap-2'>
							<span className='mr-1 text-[13px] text-ink-2'>Daraja</span>
							{Array.from({ length: parking.levels }, (_, index) => (
								<Chip
									key={index}
									active={level === index + 1}
									onClick={() => onLevelChange(index + 1)}
									aria-pressed={level === index + 1}
								>
									{index + 1}
								</Chip>
							))}
						</div>
					)}

					<BayGrid
						parking={parking}
						level={level}
						selectedBay={bay}
						heldBay={heldBay}
						// Busy and held bays render disabled, so only a bay that can
						// be taken ever reaches here.
						onSelect={picked => {
							onPick(picked)
							setOpen(false)
						}}
					/>
				</div>
			)}
		</div>
	)
}
