'use client'

import { CheckCircle2, Share2 } from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

import { BookingActionBar } from '@/components/booking/booking-action-bar'
import { BookingNotFound } from '@/components/booking/booking-not-found'
import {
	BookingTopBar,
	TopBarAction,
} from '@/components/booking/booking-top-bar'
import { InsetRows } from '@/components/booking/inset-rows'
import { PlateBadge } from '@/components/booking/plate-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { StatusPill } from '@/components/ui/chip'
import { Toast } from '@/components/ui/toast'
import { useApp } from '@/context/app-context'
import { getParking } from '@/data/parkings'
import { useBookingMeta } from '@/hooks/use-booking-meta'
import { useToast } from '@/hooks/use-toast'
import { reservationReference } from '@/lib/booking-qr'
import { formatDate, formatTime, formatUZS } from '@/lib/format'
import { screenRedirectHref } from '@/lib/reservation'
import { parkedMinutes, stayLabel } from '@/lib/session-timer'

// The paid-up record of a booking. Only a completed booking has one: any
// other stage is handed to its own screen instead of showing an estimate as
// if it were a receipt.
export default function ReceiptPage() {
	const params = useParams<{ id: string }>()
	const router = useRouter()
	const { reservations } = useApp()
	const toast = useToast<string>()

	const reservation = reservations.find(item => item.id === params.id)
	const parking = reservation ? getParking(reservation.parkingId) : undefined
	const meta = useBookingMeta(reservation?.id)

	const redirectTo = reservation ? screenRedirectHref(reservation, 'receipt') : null

	useEffect(() => {
		if (redirectTo) router.replace(redirectTo)
	}, [redirectTo, router])

	if (!reservation || !parking) return <BookingNotFound />

	const frame = (children: ReactNode) => (
		<div className='-mx-5 -mt-6 min-h-dvh bg-canvas pb-44'>
			<div className='mx-auto w-full max-w-md'>{children}</div>
		</div>
	)

	if (redirectTo) {
		return frame(
			<p className='px-4 pt-24 text-center text-[15px] text-ink-2'>
				Yo‘naltirilmoqda…
			</p>,
		)
	}

	const reference = reservationReference(reservation)
	const total = reservation.finalTotal ?? reservation.estimatedTotal
	const billedHours =
		reservation.pricePerHour > 0
			? Math.round(total / reservation.pricePerHour)
			: null
	const minutes = parkedMinutes(reservation.enteredAt, reservation.exitedAt)

	async function share() {
		const text = `${parking!.name} · ${formatUZS(total)} · ${reference.value}`
		try {
			await navigator.clipboard.writeText(text)
			toast.show('Kvitansiya nusxalandi')
		} catch {
			// Clipboard needs a secure context and permission; the figures are
			// on screen either way.
			toast.show(text)
		}
	}

	return (
		<>
			{frame(
				<>
					<BookingTopBar
						onBack={() => router.push('/parking')}
						action={
							<TopBarAction label='Ulashish' onClick={share}>
								<Share2 className='size-[18px]' />
							</TopBarAction>
						}
					>
						<p className='text-[15px] font-semibold text-ink'>Kvitansiya</p>
					</BookingTopBar>

					<div className='px-4 pt-2'>
						<Card variant='bare'>
							<div className='p-5 text-center'>
								<StatusPill tone='ok' className='mx-auto'>
									<CheckCircle2 className='size-3.5' /> To‘langan
								</StatusPill>
								<p className='mt-4 text-[32px] font-bold leading-none tracking-tight text-ink tabular'>
									{formatUZS(total)}
								</p>
								<p className='mt-3 text-[17px] font-semibold text-ink'>
									{parking.name}
								</p>
								<p className='mt-1 font-mono text-[13px] text-ink-2'>
									{reference.value}
								</p>
							</div>

							{/* The tear line: a dashed rule with a notch cut out of each
							    edge. The card clips the notches' outer halves. */}
							<div aria-hidden='true' className='relative'>
								<div className='border-t border-dashed border-hairline-strong' />
								<span className='absolute -left-3 top-1/2 size-6 -translate-y-1/2 rounded-full bg-canvas' />
								<span className='absolute -right-3 top-1/2 size-6 -translate-y-1/2 rounded-full bg-canvas' />
							</div>

							<InsetRows
								className='px-5'
								rows={[
									{
										label: 'Sana',
										value: formatDate(reservation.exitedAt ?? reservation.startAt),
									},
									{
										label: 'Kirish va chiqish',
										value: `${formatTime(reservation.enteredAt ?? reservation.startAt)} – ${reservation.exitedAt ? formatTime(reservation.exitedAt) : '—'}`,
									},
									{
										label: 'Umumiy davomiylik',
										value:
											minutes === null
												? `${reservation.durationHours} soat`
												: stayLabel(minutes),
									},
									{
										label: 'Joy / Qavat',
										value: meta ? `${meta.bay} · ${meta.level}-qavat` : null,
										show: Boolean(meta),
									},
									{
										label: 'Mashina raqami',
										value: <PlateBadge plate={reservation.vehiclePlate} />,
									},
									{
										label: 'Tarif',
										value: `${formatUZS(reservation.pricePerHour)}/soat`,
									},
									{
										label: 'Hisoblangan',
										value: billedHours === null ? '—' : `${billedHours} soat`,
										show: billedHours !== null,
									},
									{
										label: 'Jami to‘langan',
										value: formatUZS(total),
										strong: true,
									},
									{
										label: 'To‘lov usuli',
										value: 'SmartCity Demo •••• 4242 (demo)',
									},
								]}
							/>

							<p className='border-t border-hairline px-5 py-3 text-center text-[13px] text-ink-3'>
								SmartCity • Toshkent
							</p>
						</Card>

						<p className='mt-3 px-1 text-center text-[13px] leading-5 text-ink-2'>
							Demo to‘lov — hech qanday real mablag‘ yechilmadi.
						</p>
					</div>
				</>,
			)}

			<BookingActionBar>
				<Button
					variant='primary'
					size='lg'
					block
					onClick={() => router.push('/map')}
				>
					Xaritaga qaytish
				</Button>
				<button
					type='button'
					className='hit-44 mx-auto flex h-9 items-center text-[15px] font-medium text-accent'
					onClick={() => router.push('/parking')}
				>
					Bronlarimga o‘tish
				</button>
			</BookingActionBar>

			<Toast open={toast.open} message={toast.payload ?? ''} />
		</>
	)
}
