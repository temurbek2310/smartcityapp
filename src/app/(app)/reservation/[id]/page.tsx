'use client'

import { Navigation } from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

import { BookingActionBar } from '@/components/booking/booking-action-bar'
import { BookingNotFound } from '@/components/booking/booking-not-found'
import {
	BookingTopBar,
	TopBarAction,
} from '@/components/booking/booking-top-bar'
import { InsetRows } from '@/components/booking/inset-rows'
import { QrTile } from '@/components/booking/qr-tile'
import { BottomSheet } from '@/components/ui/bottom-sheet'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { StatusPill } from '@/components/ui/chip'
import { TicketPerforation } from '@/components/ui/ticket-perforation'
import { UzLicensePlate } from '@/components/ui/uz-license-plate'
import { useApp } from '@/context/app-context'
import { getParking } from '@/data/parkings'
import { useBookingMeta } from '@/hooks/use-booking-meta'
import { useClock } from '@/hooks/use-clock'
import { useDirections } from '@/hooks/use-directions'
import { reservationJourney } from '@/lib/booking-journey'
import { reservationQrPayload, reservationReference } from '@/lib/booking-qr'
import {
	formatDateTime,
	formatDuration,
	formatTime,
	formatUZS,
} from '@/lib/format'
import { destinationIdFrom } from '@/lib/navigation'
import { supersededReservationHref } from '@/lib/reservation'

// The gate pass: a booking that is waiting to be used (or that was cancelled).
// An entered booking has its own screen — /session/[id] — and a finished one
// its receipt, so this page hands those over rather than describing a stage
// it cannot. See lib/reservation for the one rule that decides where a
// booking lives.
export default function ReservationPage() {
	const params = useParams<{ id: string }>()
	const router = useRouter()
	const { reservations, cancelReservation, enterReservation } = useApp()
	const [confirmingCancel, setConfirmingCancel] = useState(false)

	const reservation = reservations.find(item => item.id === params.id)
	const parking = reservation ? getParking(reservation.parkingId) : undefined
	const meta = useBookingMeta(reservation?.id)
	const directionsTo = useDirections()

	// Deferred past the first paint so the countdown does not disagree between
	// the server's render and the client's. The same tick moves the pill across
	// the arrival window while the page stays open.
	const now = useClock(1000)

	// The one place this page navigates away from a booking's stage. Entering
	// the lot changes the status and this takes the customer to the session;
	// the button itself never navigates, so nothing can navigate twice.
	const redirectTo = reservation ? supersededReservationHref(reservation) : null

	useEffect(() => {
		// replace, not push: the pass has nothing left to say once the car is
		// inside, and Back should not return to it.
		if (redirectTo) router.replace(redirectTo)
	}, [redirectTo, router])

	if (!reservation || !parking) return <BookingNotFound />

	const frame = (children: ReactNode) => (
		<div className='-mx-4 -mt-5 min-h-dvh bg-canvas pb-[calc(144px+env(safe-area-inset-bottom))]'>
			<div className='mx-auto w-full max-w-md'>{children}</div>
		</div>
	)

	// The effect above is already on its way there; this is the one frame in
	// between, and it deliberately shows none of the pass.
	if (redirectTo) {
		return frame(
			<p className='px-4 pt-24 text-center text-[15px] text-ink-2'>
				Yo‘naltirilmoqda…
			</p>,
		)
	}

	// The QR names the reservation itself — not the lot, the bay or anything
	// on screen around it; the code under it is for a person to read out.
	const reference = reservationReference(reservation)
	const destinationId = destinationIdFrom({
		from: 'parking',
		parkingId: reservation.parkingId,
	})

	if (reservation.status === 'cancelled') {
		return (
			<>
				{frame(
					<>
						<BookingTopBar onBack={() => router.push('/parking')}>
							<p className='max-w-full truncate text-[17px] leading-[1.25] font-semibold tracking-[-0.01em] text-ink'>
								Bron
							</p>
							<p className='font-mono text-[13px] text-ink-2 tabular'>{reference.value}</p>
						</BookingTopBar>

						<div className='px-4 pt-2'>
							<Card variant='bare' className='p-5'>
								<StatusPill tone='danger'>Bekor qilingan</StatusPill>
								<h1 className='mt-3 text-[20px] font-semibold tracking-tight text-ink'>
									{parking.name}
								</h1>
								<p className='mt-1 text-[15px] text-ink-2'>
									Bu bron bekor qilingan. Uning QR kodi endi parkingga kirish
									uchun yaroqli emas.
								</p>
								<InsetRows
									className='mt-4'
									rows={[
										{
											label: 'Sana va vaqt',
											value: formatDateTime(reservation.startAt),
										},
										{
											label: 'Davomiylik',
											value: `${reservation.durationHours} soat`,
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
			</>
		)
	}

	const countdown =
		now === null ? 0 : new Date(reservation.startAt).getTime() - now

	// Derived from status, start time and the clock — never stored — so a
	// refresh agrees with it. It only decides the pill: the CTA is always
	// «Kirish», because early entry stays possible (enterReservation meters
	// an early arrival from the moment the car is inside).
	const journey = reservationJourney(reservation, now, {
		hasDestination: Boolean(destinationId),
	})
	const arriving = journey.stage === 'arrival'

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
						<p className='max-w-full truncate text-[17px] leading-[1.25] font-semibold tracking-[-0.01em] text-ink'>
							Bron
						</p>
						<p className='font-mono text-[13px] text-ink-2 tabular'>{reference.value}</p>
					</BookingTopBar>

					<div className='space-y-5 px-4 pt-2'>
						{/* The pass: solid, so nothing behind it can lower the QR's contrast. */}
						<Card variant='bare'>
							<div className='p-5'>
								<div className='flex items-start justify-between gap-3'>
									<div className='min-w-0'>
										<h1 className='text-[20px] font-semibold leading-6 tracking-tight text-ink'>
											{parking.name}
										</h1>
										<p className='mt-1 text-[15px] text-ink-2'>
											{parking.address}
										</p>
									</div>
									<StatusPill tone={arriving ? 'ok' : 'accent'} className='shrink-0'>
										{arriving ? 'Kirish oynasi ochiq' : 'Kutilmoqda'}
									</StatusPill>
								</div>

								<QrTile
									className='mt-5'
									payload={reservationQrPayload(reservation)}
									reference={reference}
									hint='Shlagbaumda QR kodni skanerlang'
								/>

								{countdown > 0 && (
									<p className='mt-3 text-center text-[13px] text-ink-2 tabular'>
										Boshlanishigacha {formatDuration(countdown)}
									</p>
								)}
							</div>

							<TicketPerforation />

							<InsetRows
								className='px-4'
								rows={[
									{
										label: 'Sana va vaqt',
										value: (
											<span className='whitespace-nowrap text-[14px]'>
												{`${formatDateTime(reservation.startAt)} – ${formatTime(reservation.endAt)}`}
											</span>
										),
									},
									{
										label: 'Davomiylik',
										value: `${reservation.durationHours} soat`,
									},
									{
										label: 'Joy / Qavat',
										value: meta ? `${meta.bay} · ${meta.level}-qavat` : null,
										show: Boolean(meta),
									},
									{
										label: 'Mashina raqami',
										value: <UzLicensePlate plate={reservation.vehiclePlate} size='sm' />,
									},
									{
										label: 'Hisoblangan summa',
										value: formatUZS(reservation.estimatedTotal),
										strong: true,
									},
								]}
							/>
						</Card>

						<p className='px-1 text-center text-[13px] leading-5 text-ink-2'>
							{parking.entranceNote}
							<br />
							Joyni bron vaqtidan keyin 15 daqiqa ushlab turamiz.
						</p>
					</div>
				</>,
			)}

			<BookingActionBar>
				<Button
					variant='primary'
					size='lg'
					block
					onClick={() => enterReservation(reservation.id)}
				>
					Kirish (Shlagbaum)
				</Button>
				{/* Never one tap: cancelling opens a confirmation sheet first. */}
				<button
					type='button'
					className='hit-44 mx-auto flex h-9 items-center text-[15px] font-medium text-danger'
					onClick={() => setConfirmingCancel(true)}
				>
					Bronni bekor qilish
				</button>
			</BookingActionBar>

			{confirmingCancel && (
				<BottomSheet
					title='Bronni bekor qilasizmi?'
					onClose={() => setConfirmingCancel(false)}
				>
					<p className='text-[15px] leading-6 text-ink-2'>
						{parking.name} · {formatDateTime(reservation.startAt)}. Bekor
						qilingach, QR kod yaroqsiz bo‘ladi.
					</p>
					<div className='mt-5 space-y-2'>
						<Button
							variant='primary'
							danger
							size='lg'
							block
							onClick={() => {
								cancelReservation(reservation.id)
								router.push('/parking')
							}}
						>
							Ha, bekor qilish
						</Button>
						<Button
							variant='ghost'
							size='lg'
							block
							onClick={() => setConfirmingCancel(false)}
						>
							Qaytish
						</Button>
					</div>
				</BottomSheet>
			)}
		</>
	)
}
