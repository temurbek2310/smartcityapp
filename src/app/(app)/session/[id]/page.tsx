'use client'

import { Navigation, QrCode } from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

import { BookingActionBar } from '@/components/booking/booking-action-bar'
import { BookingNotFound } from '@/components/booking/booking-not-found'
import {
	BookingTopBar,
	TopBarAction,
} from '@/components/booking/booking-top-bar'
import { InsetRows } from '@/components/booking/inset-rows'
import { PlateBadge } from '@/components/booking/plate-badge'
import { QrTile } from '@/components/booking/qr-tile'
import { BottomSheet } from '@/components/ui/bottom-sheet'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { StatusPill } from '@/components/ui/chip'
import { Toast } from '@/components/ui/toast'
import { useApp } from '@/context/app-context'
import { getParking } from '@/data/parkings'
import { useBookingMeta } from '@/hooks/use-booking-meta'
import { useClock } from '@/hooks/use-clock'
import { useDirections } from '@/hooks/use-directions'
import { useToast } from '@/hooks/use-toast'
import { reservationQrPayload, reservationReference } from '@/lib/booking-qr'
import { cn } from '@/lib/cn'
import { formatDuration, formatTime, formatUZS } from '@/lib/format'
import { destinationIdFrom } from '@/lib/navigation'
import { calculateFinalTotal, screenRedirectHref } from '@/lib/reservation'
import {
	sessionProgress,
	sessionTone,
	stayLabel,
	type SessionTone,
} from '@/lib/session-timer'

const TONE_TEXT: Record<SessionTone, string> = {
	ok: 'text-ink',
	warn: 'text-warn',
	danger: 'text-danger',
}
const TONE_FILL: Record<SessionTone, string> = {
	ok: 'bg-ok',
	warn: 'bg-warn',
	danger: 'bg-danger',
}
const TONE_BANNER: Record<SessionTone, string> = {
	ok: '',
	warn: 'bg-warn-soft text-warn',
	danger: 'bg-danger-soft text-danger',
}

// The running session: the clock, the bill as it grows, +1 soat and the way
// out. A booking that is not inside the lot has another screen, so this one
// hands over (see lib/reservation) instead of describing a stage it cannot.
export default function SessionPage() {
	const params = useParams<{ id: string }>()
	const router = useRouter()
	const { reservations, extendReservation, exitReservation } = useApp()
	const toast = useToast<string>()
	const [showQr, setShowQr] = useState(false)
	const [showPay, setShowPay] = useState(false)

	const reservation = reservations.find(item => item.id === params.id)
	const parking = reservation ? getParking(reservation.parkingId) : undefined
	const meta = useBookingMeta(reservation?.id)
	const directionsTo = useDirections()

	// Deferred past the first paint so the countdown does not disagree between
	// the server's render and the client's. Null until the first tick: the
	// timer then shows a neutral placeholder rather than a false «vaqt tugadi».
	const now = useClock(1000)

	// The one place this page navigates away. Paying and leaving changes the
	// status and this takes the customer to the receipt; the confirm button
	// never navigates itself, so nothing can navigate twice.
	const redirectTo = reservation ? screenRedirectHref(reservation, 'session') : null

	useEffect(() => {
		// replace, not push: a paid-up session has nothing left to show, and
		// Back from the receipt belongs to the bookings list.
		if (redirectTo) router.replace(redirectTo)
	}, [redirectTo, router])

	// «Chiqish» deep links (?exit=1) open the pay-and-exit sheet, so ending a
	// session stays one tap from wherever it is linked. Read off location
	// rather than through useSearchParams(), the way AuthGate does, so this
	// route keeps its own rendering mode.
	useEffect(() => {
		const timer = window.setTimeout(() => {
			if (new URLSearchParams(window.location.search).get('exit') === '1') {
				setShowPay(true)
			}
		}, 0)
		return () => window.clearTimeout(timer)
	}, [])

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
	const destinationId = destinationIdFrom({
		from: 'parking',
		parkingId: reservation.parkingId,
	})

	const endMs = new Date(reservation.endAt).getTime()
	// The paid window runs from entry (enterReservation re-bases endAt on it),
	// and an extension moves only the end — so this stays the real start.
	const startMs = new Date(
		reservation.enteredAt ??
			endMs - reservation.durationHours * 3_600_000,
	).getTime()

	const remaining = now === null ? null : endMs - now
	const tone: SessionTone = remaining === null ? 'ok' : sessionTone(remaining)
	const overtime = tone === 'danger'
	const progress = now === null ? 0 : sessionProgress(startMs, endMs, now)

	// Billed by the hour from entry, so it only matches estimatedTotal while
	// the car sits inside its booked duration.
	const runningTotal =
		now === null
			? reservation.estimatedTotal
			: calculateFinalTotal(reservation, new Date(now))
	const billedHours =
		reservation.pricePerHour > 0
			? Math.round(runningTotal / reservation.pricePerHour)
			: null
	const stayMinutes =
		now === null ? 0 : Math.max(0, Math.floor((now - startMs) / 60_000))

	const nudge = tone !== 'ok'

	return (
		<>
			{frame(
				<>
					<BookingTopBar
						onBack={() => router.push('/parking')}
						action={
							destinationId ? (
								<TopBarAction
									label='Yo‘nalish'
									onClick={() => directionsTo.openId(destinationId)}
								>
									<Navigation className='size-[18px]' />
								</TopBarAction>
							) : undefined
						}
					>
						<p className='max-w-full truncate text-[15px] font-semibold text-ink'>
							{parking.name}
						</p>
						{meta && (
							<span className='mt-0.5 rounded-chip bg-surface-2 px-2 font-mono text-[13px] font-semibold text-ink-2'>
								{meta.bay}
							</span>
						)}
					</BookingTopBar>

					<div className='space-y-3 px-4 pt-2'>
						{/* The timer: solid, big, and calm — it never flashes. */}
						<Card variant='bare' className='p-6 text-center'>
							<StatusPill
								tone={tone}
								className='mx-auto'
							>
								<span
									className={cn(
										'size-1.5 rounded-full',
										TONE_FILL[tone],
										!overtime && 'animate-pulse',
									)}
								/>
								{overtime ? 'Vaqt tugadi' : 'Faol sessiya'}
							</StatusPill>

							<p className='mt-5 text-[13px] text-ink-2'>
								{overtime ? 'Ortiqcha vaqt' : 'Qolgan vaqt'}
							</p>
							<p
								role='timer'
								className={cn(
									'mt-1 text-[44px] font-bold leading-none tracking-tight tabular transition-colors duration-500',
									remaining === null ? 'text-ink-3' : TONE_TEXT[tone],
								)}
							>
								{remaining === null
									? '––:––:––'
									: formatDuration(Math.abs(remaining))}
							</p>

							<div
								aria-hidden='true'
								className='mx-auto mt-5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2'
							>
								<div
									className={cn(
										'h-full rounded-full transition-[width,background-color] duration-500',
										TONE_FILL[tone],
									)}
									style={{ width: `${Math.round(progress * 100)}%` }}
								/>
							</div>
							<div className='mt-2 flex items-center justify-between text-[13px] text-ink-2 tabular'>
								<span>Kirish {formatTime(startMs)}</span>
								<span>Tugash {formatTime(endMs)}</span>
							</div>
							<p className='mt-3 text-[15px] text-ink tabular'>
								<span className='text-ink-2'>Joriy hisob </span>
								<span className='font-semibold'>{formatUZS(runningTotal)}</span>
							</p>

							{nudge && (
								<p
									className={cn(
										'mt-4 rounded-[12px] px-3 py-2.5 text-[13px] font-medium',
										TONE_BANNER[tone],
									)}
								>
									{overtime
										? 'Vaqt tugadi — +1 soat qo‘shing yoki chiqing.'
										: 'Vaqt tugayapti — +1 soat qo‘shishingiz mumkin.'}
								</p>
							)}
						</Card>

						<div className='grid grid-cols-2 gap-3'>
							<Button
								variant={nudge ? 'primary' : 'secondary'}
								size='lg'
								className='flex-col gap-0! leading-tight'
								onClick={() => {
									extendReservation(reservation.id, 1)
									toast.show('Vaqt 1 soatga uzaytirildi')
								}}
							>
								<span>+1 soat uzaytirish</span>
								<span className='text-[12px] font-medium opacity-80'>
									+{formatUZS(reservation.pricePerHour)}
								</span>
							</Button>
							<Button
								variant='outline'
								size='lg'
								onClick={() => setShowQr(true)}
							>
								<QrCode className='size-[18px]' /> Chiqish QR kodi
							</Button>
						</div>

						<Card variant='bare' className='px-5'>
							<InsetRows
								rows={[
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
										label: 'Soatlik tarif',
										value: formatUZS(reservation.pricePerHour),
									},
									{
										label: 'Joriy hisob',
										value: formatUZS(runningTotal),
										strong: true,
									},
								]}
							/>
						</Card>
					</div>
				</>,
			)}

			<BookingActionBar>
				<Button
					variant='primary'
					size='lg'
					block
					onClick={() => setShowPay(true)}
				>
					Chiqish va to‘lash
				</Button>
			</BookingActionBar>

			<Toast open={toast.open} message={toast.payload ?? ''} />

			{showQr && (
				<BottomSheet title='Chiqish QR kodi' onClose={() => setShowQr(false)}>
					{/* The same reservation QR as at the entrance: the gate resolves
					    the booking and its status says the car is leaving. */}
					<QrTile
						payload={reservationQrPayload(reservation)}
						reference={reference}
						hint='Shlagbaumda QR kodni skanerlang'
					/>
					<p className='mt-3 text-center text-[13px] text-ink-2'>
						Demo: shlagbaum skaneri o‘rniga simulyator ishlaydi.
					</p>
				</BottomSheet>
			)}

			{showPay && (
				<BottomSheet
					title='Chiqish va to‘lash'
					onClose={() => setShowPay(false)}
				>
					<InsetRows
						rows={[
							{ label: 'Davomiylik', value: stayLabel(stayMinutes) },
							{
								label: 'Hisoblangan',
								value:
									billedHours === null
										? '—'
										: `${billedHours} soat × ${formatUZS(reservation.pricePerHour)}`,
							},
							{
								label: 'Jami',
								value: formatUZS(runningTotal),
								strong: true,
							},
							{
								label: 'To‘lov usuli',
								value: 'SmartCity Demo •••• 4242',
							},
						]}
					/>
					<p className='mt-3 text-[13px] leading-5 text-ink-2'>
						Demo to‘lov — haqiqiy mablag‘ yechilmaydi. Yakuniy summa chiqish
						lahzasida hisoblanadi.
					</p>
					<div className='mt-5 space-y-2'>
						<Button
							variant='primary'
							size='lg'
							block
							onClick={() => exitReservation(reservation.id)}
						>
							{`To‘lash va chiqish · ${formatUZS(runningTotal)}`}
						</Button>
						<Button
							variant='ghost'
							size='lg'
							block
							onClick={() => setShowPay(false)}
						>
							Qaytish
						</Button>
					</div>
				</BottomSheet>
			)}
		</>
	)
}
