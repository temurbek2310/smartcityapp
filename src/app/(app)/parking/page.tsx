'use client'

import { ChevronRight, CircleParking, Navigation, QrCode } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { useApp } from '@/context/app-context'
import { getParking } from '@/data/parkings'
import { useBookingMetaMap } from '@/hooks/use-booking-meta'
import { useClock } from '@/hooks/use-clock'
import { cn } from '@/lib/cn'
import {
	formatCountdown,
	formatDate,
	formatDateTime,
	formatTime,
	formatUZS,
} from '@/lib/format'
import { reservationHref } from '@/lib/reservation'
import { durationLabel } from '@/lib/service-slots'
import type { Reservation } from '@/lib/types'

// Under this much time left the timer stops reading as calm.
const LOW_TIME_MS = 15 * 60_000

type Tone = 'ok' | 'warn' | 'danger' | 'neutral'

const TONES: Record<Tone, string> = {
	ok: 'bg-ok-soft text-ok',
	warn: 'bg-warn-soft text-warn',
	danger: 'bg-danger-soft text-danger',
	neutral: 'bg-surface-2 text-ink-2',
}

function Pill({ tone, children }: { tone: Tone; children: string }) {
	return (
		<span
			className={cn(
				'inline-flex h-6 shrink-0 items-center rounded-chip px-2.5 text-[12px] font-medium',
				TONES[tone],
			)}
		>
			{children}
		</span>
	)
}

function BayBadge({ bay, level }: { bay: string; level: number }) {
	return (
		<span className='inline-flex h-6 items-center gap-1.5 rounded-control bg-accent-soft px-2.5 text-[12px] font-medium text-accent tabular'>
			<span className='font-mono font-bold'>{bay}</span>
			<span>{level}-daraja</span>
		</span>
	)
}

function SectionTitle({ children }: { children: string }) {
	return (
		<h2 className='px-1 text-[12px] leading-[1.3] font-semibold uppercase tracking-[0.04em] text-ink-3'>
			{children}
		</h2>
	)
}

export default function BookingsPage() {
	const router = useRouter()
	const { reservations } = useApp()
	// Once a second: the hero is a live countdown. Null until the first tick, so
	// the server and the first client paint agree.
	const now = useClock(1000)

	const { active, upcoming, history } = useMemo(() => {
		const byStart = (a: Reservation, b: Reservation) =>
			new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
		return {
			active: reservations.filter(item => item.status === 'active'),
			upcoming: reservations.filter(item => item.status === 'reserved').sort(byStart),
			// The store keeps newest first, which is the order a history wants.
			history: reservations.filter(
				item => item.status === 'completed' || item.status === 'cancelled',
			),
		}
	}, [reservations])

	const meta = useBookingMetaMap(
		[...active, ...upcoming].map(reservation => reservation.id),
	)

	if (reservations.length === 0) {
		return (
			<div className='-mx-4 -mt-5 min-h-[calc(100dvh-var(--spacing-nav))] bg-canvas px-4 pb-[calc(108px+env(safe-area-inset-bottom))] pt-5'>
				<div className='mx-auto w-full max-w-md'>
					<h1 className='text-[28px] leading-[1.15] font-bold tracking-[-0.02em] text-ink'>
						Bronlarim
					</h1>

					<EmptyState
						className='mt-16'
						icon={CircleParking}
						title='Hozircha bronlar yo‘q'
						text='Xaritadan qulay parkingni tanlab, joyni oldindan band qiling.'
						href='/map'
						action='Xaritadan parking topish'
					/>
				</div>
			</div>
		)
	}

	return (
		<div className='-mx-4 -mt-5 min-h-[calc(100dvh-var(--spacing-nav))] bg-canvas px-4 pb-[calc(108px+env(safe-area-inset-bottom))] pt-5'>
			<div className='mx-auto w-full max-w-md space-y-5'>
				<h1 className='text-[28px] leading-[1.15] font-bold tracking-[-0.02em] text-ink'>
					Bronlarim
				</h1>

				{active.length > 0 && (
					<section className='space-y-2'>
						<SectionTitle>Faol sessiya</SectionTitle>
						<div className='space-y-3'>
							{active.map(reservation => {
								const parking = getParking(reservation.parkingId)
								const bay = meta[reservation.id]
								const remaining =
									now === null ? null : new Date(reservation.endAt).getTime() - now
								const tone: Tone =
									remaining === null
										? 'ok'
										: remaining <= 0
											? 'danger'
											: remaining < LOW_TIME_MS
												? 'warn'
												: 'ok'

								return (
									<Card key={reservation.id} className='p-4'>
										<div className='flex items-center justify-between gap-3'>
											<Pill tone={tone}>
												{tone === 'danger'
													? 'Vaqt tugadi'
													: tone === 'warn'
														? 'Vaqt oz qoldi'
														: 'Faol'}
											</Pill>
											{bay && <BayBadge bay={bay.bay} level={bay.level} />}
										</div>

										<p
											className={cn(
												'mt-4 text-[44px] font-bold leading-none tracking-tight tabular',
												tone === 'danger'
													? 'text-danger'
													: tone === 'warn'
														? 'text-warn'
														: 'text-ink',
											)}
										>
											{remaining === null ? '--:--' : formatCountdown(remaining)}
										</p>
										<p className='mt-1.5 text-[13px] text-ink-2 tabular'>
											{remaining !== null && remaining <= 0
												? 'Belgilangan vaqt o‘tdi'
												: `${formatTime(reservation.endAt)} gacha`}
										</p>

										<p className='mt-4 truncate text-[16px] leading-[1.3] font-semibold text-ink'>
											{parking?.name ?? 'Parking'}
										</p>

										<Button
											variant='primary'
											size='lg'
											block
											className='mt-4'
											onClick={() => router.push(reservationHref(reservation))}
										>
											<span>Taymerni ochish</span>
											<ChevronRight aria-hidden='true' className='size-4 shrink-0' strokeWidth={1.9} />
										</Button>
									</Card>
								)
							})}
						</div>
					</section>
				)}

				{upcoming.length > 0 && (
					<section className='space-y-2'>
						<SectionTitle>Kutilmoqda</SectionTitle>
						<div className='space-y-3'>
							{upcoming.map(reservation => {
								const parking = getParking(reservation.parkingId)
								const bay = meta[reservation.id]

								return (
									<Card key={reservation.id}>
										<Link
											href={reservationHref(reservation)}
											className='-m-1 block rounded-control p-1'
										>
											<div className='flex items-start justify-between gap-3'>
												<p className='min-w-0 truncate text-[16px] leading-[1.3] font-semibold text-ink'>
													{parking?.name ?? 'Parking'}
												</p>
												{bay && <BayBadge bay={bay.bay} level={bay.level} />}
											</div>
											<p className='mt-1 text-[13px] leading-[1.35] text-ink-2 tabular'>
												{formatDateTime(reservation.startAt)} –{' '}
												{formatTime(reservation.endAt)}
											</p>
											<p className='mt-0.5 text-[13px] leading-[1.35] text-ink-3 tabular'>
												{durationLabel(reservation.durationHours * 60)} ·{' '}
												{formatUZS(reservation.estimatedTotal)}
											</p>
										</Link>

										<div className='mt-3 grid grid-cols-2 gap-2.5'>
											<Button
												variant='primary'
												block
												onClick={() => router.push(reservationHref(reservation))}
											>
												<QrCode className='size-[18px] shrink-0' strokeWidth={1.9} />
												<span>Kirish / QR</span>
											</Button>
											<Button
												variant='secondary'
												block
												onClick={() =>
													router.push(`/map?parkingId=${reservation.parkingId}`)
												}
											>
												<Navigation className='size-[18px] shrink-0' strokeWidth={1.9} />
												<span>Marshrut</span>
											</Button>
										</div>
									</Card>
								)
							})}
						</div>
					</section>
				)}

				{history.length > 0 && (
					<section className='space-y-2'>
						<SectionTitle>Tarix</SectionTitle>
						<div className='divide-y divide-hairline overflow-hidden rounded-card border-[0.5px] border-hairline bg-surface'>
							{history.map(reservation => {
								const parking = getParking(reservation.parkingId)
								const done = reservation.status === 'completed'

								return (
									<Link
										key={reservation.id}
										href={reservationHref(reservation)}
										className='flex min-h-[60px] items-center gap-3 px-4 py-3'
									>
										<div className='min-w-0 flex-1'>
											<p className='truncate text-[15px] leading-[1.3] font-semibold text-ink'>
												{parking?.name ?? 'Parking'}
											</p>
											<p className='mt-0.5 truncate text-[13px] leading-[1.35] text-ink-2 tabular'>
												{formatDate(reservation.startAt)} ·{' '}
												{durationLabel(reservation.durationHours * 60)}
											</p>
										</div>

										<div className='flex shrink-0 flex-col items-end gap-1'>
											<Pill tone={done ? 'ok' : 'neutral'}>
												{done ? 'Tugagan' : 'Bekor qilingan'}
											</Pill>
											<span
												className={cn(
													'text-[13px] font-semibold tabular',
													done ? 'text-ink' : 'text-ink-3 line-through',
												)}
											>
												{formatUZS(
													done
														? (reservation.finalTotal ?? reservation.estimatedTotal)
														: reservation.estimatedTotal,
												)}
											</span>
										</div>

										<ChevronRight className='size-4 shrink-0 text-ink-3' />
									</Link>
								)
							})}
						</div>
					</section>
				)}

				<Link
					href='/map'
					className='flex min-h-11 items-center justify-center gap-1 text-[15px] font-medium text-accent'
				>
					<span>Barcha parkinglar xaritada</span>
					<ChevronRight aria-hidden='true' className='size-4 shrink-0' strokeWidth={1.9} />
				</Link>
			</div>
		</div>
	)
}
