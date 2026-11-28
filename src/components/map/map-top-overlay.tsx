'use client'

import { ChevronRight, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useRef } from 'react'

import { LiquidGlass } from '@/components/ui/liquid-glass'
import { useClock } from '@/hooks/use-clock'
import { formatCountdown, formatTime } from '@/lib/format'
import { reservationHref } from '@/lib/reservation'
import type { Reservation } from '@/lib/types'

// The two floating pieces over the map: the search bar and, while the
// customer holds a live booking, a pill that shows it ticking. The wrapper
// lets pointers through so the map still pans in the gaps; only the pieces
// themselves catch them. These are the only glass surfaces in the top chrome.
export function MapTopOverlay({
	searching,
	query,
	onQueryChange,
	onOpenSearch,
	onCloseSearch,
	reservation,
	parkingName,
}: {
	searching: boolean
	query: string
	onQueryChange: (query: string) => void
	onOpenSearch: () => void
	onCloseSearch: () => void
	reservation?: Reservation
	parkingName?: string
}) {
	const inputRef = useRef<HTMLInputElement>(null)

	return (
		<div className='pointer-events-none absolute inset-x-0 top-[calc(12px+env(safe-area-inset-top))] z-40 space-y-2 px-4'>
			{searching ? (
				<LiquidGlass
					radius={999}
					tint={0.5}
					className='pointer-events-auto flex h-12 items-center gap-2.5 px-4 shadow-float'
				>
					<Search className='size-[18px] shrink-0 text-ink-2' />
					<input
						ref={inputRef}
						autoFocus
						value={query}
						onChange={event => onQueryChange(event.target.value)}
						placeholder='Parking yoki manzil qidiring'
						aria-label='Parking yoki manzil qidirish'
						enterKeyHint='search'
						className='min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3'
					/>
					{query ? (
						<button
							type='button'
							aria-label='Tozalash'
							onClick={() => {
								onQueryChange('')
								inputRef.current?.focus()
							}}
							className='hit-44 grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-3'
						>
							<X className='size-3.5' />
						</button>
					) : (
						<button
							type='button'
							onClick={onCloseSearch}
							className='hit-44 shrink-0 text-[14px] font-semibold text-accent'
						>
							Bekor
						</button>
					)}
				</LiquidGlass>
			) : (
				<LiquidGlass
					as='button'
					type='button'
					radius={999}
					tint={0.5}
					onClick={onOpenSearch}
					aria-label='Qidirish'
					className='pointer-events-auto flex h-12 w-full min-h-[44px] items-center gap-2.5 px-4 text-left shadow-float'
				>
					<Search className='size-[18px] shrink-0 text-ink-2' />
					<span className='flex-1 text-[15px] text-ink-2'>Qayerga borasiz?</span>
				</LiquidGlass>
			)}

			{!searching && reservation && (
				<SessionPill reservation={reservation} parkingName={parkingName} />
			)}
		</div>
	)
}

function SessionPill({
	reservation,
	parkingName,
}: {
	reservation: Reservation
	parkingName?: string
}) {
	// Null until the first client tick, so the server markup and first paint
	// agree; the pill then simply shows its status without a countdown.
	const now = useClock(1000)
	const active = reservation.status === 'active'
	const startsAt = new Date(reservation.startAt).getTime()
	const endsAt = new Date(reservation.endAt).getTime()

	let detail: string | null = null
	if (now !== null) {
		detail =
			active || now >= startsAt
				? `${formatCountdown(endsAt - now)} qoldi`
				: `${formatTime(reservation.startAt)} da`
	}

	return (
		<LiquidGlass
			as={Link}
			href={reservationHref(reservation)}
			radius={999}
			tint={0.5}
			aria-label={`${active ? 'Aktiv parking' : 'Bron'}${parkingName ? `, ${parkingName}` : ''}${detail ? `, ${detail}` : ''}`}
			className='pointer-events-auto mx-auto flex min-h-[44px] w-fit max-w-full items-center gap-2 px-4 shadow-float'
		>
			<span
				aria-hidden='true'
				className='size-2 shrink-0 rounded-full bg-ok'
			/>
			<span className='truncate text-[13.5px] font-semibold text-ink'>
				{active ? 'Aktiv parking' : 'Bron'}
				{detail && (
					<>
						<span className='px-1.5 text-ink-3'>•</span>
						<span className='tabular'>{detail}</span>
					</>
				)}
			</span>
			<ChevronRight className='size-4 shrink-0 text-ink-2' />
		</LiquidGlass>
	)
}
