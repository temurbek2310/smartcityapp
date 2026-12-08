'use client'

import {
	CalendarClock,
	ChevronDown,
	ChevronLeft,
	Navigation,
	TriangleAlert,
} from 'lucide-react'
import Link from 'next/link'
import { notFound, useParams, useRouter } from 'next/navigation'
import { useMemo, useRef, useState } from 'react'

import { BookingBayPicker } from '@/components/parking/booking-bay-picker'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Chip } from '@/components/ui/chip'
import { HorizontalRail } from '@/components/ui/horizontal-rail'
import { LiquidGlass } from '@/components/ui/liquid-glass'
import { useRefreshSignal } from '@/components/ui/pull-to-refresh'
import { Toast } from '@/components/ui/toast'
import { UzLicensePlate } from '@/components/ui/uz-license-plate'
import { useApp } from '@/context/app-context'
import { PARKINGS, getParking } from '@/data/parkings'
import { useBookingMeta } from '@/hooks/use-booking-meta'
import { useClock } from '@/hooks/use-clock'
import { useToast } from '@/hooks/use-toast'
import { parkingAvailability } from '@/lib/availability'
import { bayMap, firstFreeBay, isBaySelectable } from '@/lib/bay-map'
import { saveBookingMeta } from '@/lib/booking-meta'
import { cn } from '@/lib/cn'
import { formatDistance, formatTime, formatUZS } from '@/lib/format'
import { liveAvailability } from '@/lib/live-availability'
import {
	BOOKING_DURATIONS,
	BOOKING_HOLD_MINUTES,
	bookingDraftWindow,
	bookingSummaryLabel,
	bookingTotal,
	isSlotPast,
	makeBookingDraft,
	nearestAlternative,
	resolveBay,
	type ParkingBookingDraft,
} from '@/lib/parking-booking'
import {
	isParkingStartPast,
	PARKING_ARRIVAL_SLOTS,
	PARKING_NOW_SLOT,
} from '@/lib/parking-time'
import { formatUzbekPlate, normalizeUzbekPlate } from '@/lib/plate'
import {
	findLiveReservationForParking,
	findOverlappingReservation,
	reservationHref,
} from '@/lib/reservation'
import type { Parking, ParkingAmenity } from '@/lib/types'

const AMENITY_LABELS: Record<ParkingAmenity, string> = {
	CCTV: 'Videokuzatuv',
	'EV Charging': 'EV quvvatlash',
	Valet: 'Valet',
	Covered: 'Yopiq',
	Accessible: 'Nogironlar uchun',
	Security: 'Qo‘riqlanadi',
	'Bike Parking': 'Velosiped',
	'Car Wash': 'Avtomoyka',
}

// The amenity pills for one lot. Where the catalog carries a count, the count
// decides: magic-city has evChargers but no 'EV Charging' in amenities, and the
// floor plan already draws those bays, so omitting them here would make the
// same screen contradict itself.
function amenityLabels(parking: Parking) {
	const labels = parking.amenities
		.filter(item => item !== 'EV Charging' && item !== 'Accessible')
		.map(item => AMENITY_LABELS[item])
	if (parking.evChargers > 0) labels.push(AMENITY_LABELS['EV Charging'])
	if (parking.accessibleSpaces > 0) labels.push(AMENITY_LABELS.Accessible)
	return labels
}

function tariffLabel(parking: Parking, value: number) {
	if (parking.pricePerHour === 0) return 'Bepul'
	return value > 0 ? formatUZS(value) : '—'
}

export default function ParkingBookingPage() {
	const params = useParams<{ id: string }>()
	const base = getParking(params.id)
	if (!base) notFound()
	// Keyed so a different lot always starts from its own fresh draft.
	return <BookingScreen key={base.id} base={base} />
}

function SectionTitle({ children }: { children: string }) {
	return (
		<h2 className='px-1 text-[12px] leading-[1.3] font-semibold uppercase tracking-[0.04em] text-ink-3'>
			{children}
		</h2>
	)
}

function BookingScreen({ base }: { base: Parking }) {
	const router = useRouter()
	const { reservations, user, createReservation, updateProfile } = useApp()
	const toast = useToast<string>()

	// The same demo jitter the map and list read, so «12 ta bo‘sh» here is the
	// number the customer just saw there. Full lots stay full.
	const { tick } = useRefreshSignal()
	const parking = useMemo(() => liveAvailability(base, tick), [base, tick])
	const { percent, full } = parkingAvailability(parking)

	const [draft, setDraft] = useState<ParkingBookingDraft>(() =>
		makeBookingDraft(parking, Date.now()),
	)
	// Guards a double tap on «Band qilish». A ref rather than state because two
	// clicks can land before React re-renders.
	const submittingRef = useRef(false)
	const [submitting, setSubmitting] = useState(false)
	const [infoOpen, setInfoOpen] = useState(false)
	const [plateEditing, setPlateEditing] = useState(false)
	const [plateDraft, setPlateDraft] = useState('')

	// Past slots are read against a moving clock; before its first tick the
	// moment the form opened is the best answer.
	const clock = useClock(30_000)
	const slotNow = clock ?? draft.now

	const heldReservation = findLiveReservationForParking(reservations, parking.id)
	const heldMeta = useBookingMeta(heldReservation?.id)
	const heldBay = heldMeta?.level === draft.level ? heldMeta.bay : null

	const bay = resolveBay(parking, draft, heldBay)
	const total = bookingTotal(parking, draft.hours)
	const alternative = full ? nearestAlternative(parking, PARKINGS) : null

	// The booking the customer already holds across the window this draft asks
	// for, shown before they reach for the button. Confirm re-checks against
	// the real clock, because a «Hozir» start keeps moving.
	const conflict = useMemo(
		() => findOverlappingReservation(reservations, bookingDraftWindow(draft)),
		[reservations, draft],
	)
	const conflictParking = conflict
		? PARKINGS.find(item => item.id === conflict.parkingId)
		: undefined

	const startPast = isSlotPast(draft.dayKey, draft.slot, slotNow)
	const arrival = formatTime(bookingDraftWindow(draft).startAt)

	const tone = full || percent < 15 ? 'danger' : percent < 30 ? 'warn' : 'ok'

	function setDay(dayKey: string) {
		setDraft(current => ({
			...current,
			dayKey,
			// A slot that was fine tomorrow may already be gone today.
			slot: isSlotPast(dayKey, current.slot, Date.now())
				? PARKING_NOW_SLOT
				: current.slot,
		}))
	}

	function setLevel(level: number) {
		setDraft(current => ({
			...current,
			level,
			bay: firstFreeBay(parking, level, heldMeta?.level === level ? [heldMeta.bay] : []) ?? '',
		}))
	}

	function savePlate() {
		if (normalizeUzbekPlate(plateDraft).length < 5) return
		updateProfile({ vehiclePlate: formatUzbekPlate(plateDraft) })
		setPlateEditing(false)
	}

	function confirm() {
		// Two taps before the page unmounts would otherwise book twice.
		if (submittingRef.current) return
		if (parking.availableSpaces <= 0) return toast.show('Bu parking hozir to‘la')

		// Against the real clock, not the one the form opened with: «Hozir» keeps
		// moving, and a fixed time can go by while the page is open.
		const currentTime = Date.now()
		const span = bookingDraftWindow(draft, currentTime)
		if (isParkingStartPast(span.startAt, currentTime)) {
			return toast.show('Tanlangan kelish vaqti o‘tib ketgan')
		}

		// Before anything about bays: if the customer is already parked somewhere
		// during this window, no bay makes the booking valid.
		if (findOverlappingReservation(reservations, span)) {
			return toast.show('Bu vaqtda sizda boshqa parking broni mavjud')
		}

		const picked = bayMap(parking, draft.level).bays.find(item => item.id === bay)
		if (!picked || !isBaySelectable(picked.state)) {
			return toast.show('Bo‘sh joyni tanlang')
		}

		submittingRef.current = true
		setSubmitting(true)

		try {
			const attempt = createReservation({
				parkingId: parking.id,
				startAt: span.startAt.toISOString(),
				durationHours: draft.hours,
				pricePerHour: parking.pricePerHour,
			})
			// The store applies the same overlap rule as the check above; it only
			// refuses here when the list it holds is newer than this render.
			if (!attempt.ok) {
				submittingRef.current = false
				setSubmitting(false)
				return toast.show('Bu vaqtda sizda boshqa parking broni mavjud')
			}

			saveBookingMeta(attempt.created.id, {
				bay,
				level: draft.level,
				holdMinutes: BOOKING_HOLD_MINUTES,
			})

			// Straight to the booking's own confirmation: QR, countdown, the way in.
			router.push(`/reservation/${attempt.created.id}`)
		} catch {
			// Nothing was stored, so let the customer try again.
			submittingRef.current = false
			setSubmitting(false)
			toast.show('Bron yaratilmadi. Profilga qayta kirib ko‘ring.')
		}
	}

	const cta = full
		? 'To‘la'
		: conflict
			? 'Vaqt band'
			: startPast
				? 'Vaqtni tanlang'
				: !bay
					? 'Joy yo‘q'
					: 'Band qilish'
	const blocked = full || Boolean(conflict) || startPast || !bay || submitting

	const plate = user?.vehiclePlate
	const hasPlate = normalizeUzbekPlate(plate).length > 0
	const editingPlate = plateEditing || !hasPlate

	return (
		<div className='-mx-4 -mt-5 min-h-dvh bg-canvas pb-[calc(112px+env(safe-area-inset-bottom))]'>
			<div className='mx-auto w-full max-w-md'>
				{/* Floating chrome: the only glass on this screen besides the booking
				    bar. Everything the customer reads sits on solid cards. */}
				<div className='sticky top-0 z-20 grid grid-cols-[44px_1fr_44px] items-center gap-2 border-b border-hairline/60 bg-canvas/80 px-4 pb-2 pt-[calc(10px+env(safe-area-inset-top))] backdrop-blur-md'>
					<Button
						variant='glass'
						radius={999}
						aria-label='Ortga'
						className='size-11 shrink-0 px-0'
						onClick={() => router.back()}
					>
						<ChevronLeft className='size-5 shrink-0' strokeWidth={1.75} />
					</Button>

					<div className='glass-panel flex h-9 min-w-0 items-center justify-center rounded-full px-4'>
						<p className='truncate text-[13px] font-medium text-ink-2'>
							{parking.name}
						</p>
					</div>

					<Button
						variant='glass'
						radius={999}
						aria-label='Xaritada yo‘nalish'
						className='size-11 shrink-0 px-0'
						onClick={() => router.push(`/map?parkingId=${parking.id}`)}
					>
						<Navigation className='size-[18px] shrink-0' strokeWidth={1.9} />
					</Button>
				</div>

				<div className='space-y-5 px-4 pt-2'>
					<Card>
						<h1 className='text-[22px] font-semibold tracking-tight text-ink'>
							{parking.name}
						</h1>
						<p className='mt-1 text-[14px] text-ink-2'>{parking.address}</p>
						<p className='mt-0.5 text-[13px] text-ink-3 tabular'>
							{parking.workingHours}
						</p>

						<div className='mt-3 flex flex-wrap items-center gap-2'>
							<span
								className={cn(
									'inline-flex h-7 items-center rounded-chip px-3 text-[13px] font-medium tabular',
									tone === 'ok' && 'bg-ok-soft text-ok',
									tone === 'warn' && 'bg-warn-soft text-warn',
									tone === 'danger' && 'bg-danger-soft text-danger',
								)}
							>
								{full ? 'Bo‘sh joy yo‘q' : `${parking.availableSpaces} ta bo‘sh joy`}
							</span>
							<span className='inline-flex h-7 items-center rounded-chip bg-surface-2 px-3 text-[13px] font-medium text-ink tabular'>
								{parking.pricePerHour
									? `${formatUZS(parking.pricePerHour)}/soat`
									: 'Bepul'}
							</span>
						</div>

						{amenityLabels(parking).length > 0 && (
							<div className='mt-3 flex flex-wrap gap-1.5'>
								{amenityLabels(parking).map(label => (
									<span
										key={label}
										className='rounded-chip border-[0.5px] border-hairline px-2.5 py-1 text-[12px] text-ink-2'
									>
										{label}
									</span>
								))}
							</div>
						)}
					</Card>

					{full && (
						<div
							role='status'
							className='rounded-card bg-danger-soft p-4'
						>
							<div className='flex items-start gap-3'>
								<TriangleAlert className='mt-0.5 size-5 shrink-0 text-danger' />
								<div className='min-w-0 flex-1'>
									<p className='text-[15px] font-semibold text-ink'>
										Parking hozir to‘la
									</p>
									<p className='mt-1 text-[13px] leading-5 text-ink-2'>
										Hozircha band qilish mumkin emas.
										{alternative
											? ' Yaqin atrofdagi boshqa parkingni ko‘ring.'
											: ' Keyinroq qayta urinib ko‘ring.'}
									</p>
								</div>
							</div>
							{alternative && (
								<Link
									href={`/parking/${alternative.parking.id}`}
									className='mt-3 flex min-h-11 items-center justify-between gap-3 rounded-control bg-surface px-3.5 py-2.5'
								>
									<span className='min-w-0'>
										<span className='block truncate text-[14px] font-semibold text-ink'>
											{alternative.parking.name}
										</span>
										<span className='block text-[12px] text-ink-2 tabular'>
											{formatDistance(alternative.km)} · {alternative.parking.availableSpaces} ta
											bo‘sh joy
										</span>
									</span>
									<span className='shrink-0 text-[13px] font-medium text-accent'>
										Ochish →
									</span>
								</Link>
							)}
						</div>
					)}

					{/* A full lot cannot be booked, so the form is shown but inert. */}
					<fieldset
						disabled={full}
						className={cn('m-0 min-w-0 space-y-5 border-0 p-0', full && 'opacity-50')}
					>
						<section className='space-y-2'>
							<SectionTitle>Sana va boshlanish vaqti</SectionTitle>
							<Card>
								<HorizontalRail className='-mx-4 w-[calc(100%+2rem)]! gap-1.5! px-4'>
									{draft.days.map(day => (
										<Chip
											key={day.key}
											active={draft.dayKey === day.key}
											aria-pressed={draft.dayKey === day.key}
											onClick={() => setDay(day.key)}
											className='px-3'
										>
											{day.label}
										</Chip>
									))}
								</HorizontalRail>

								<div className='mt-3 grid grid-cols-4 gap-2'>
									{PARKING_ARRIVAL_SLOTS.map(slot => {
										const past = isSlotPast(draft.dayKey, slot, slotNow)
										return (
											<Chip
												key={slot}
												active={draft.slot === slot}
												aria-pressed={draft.slot === slot}
												disabled={past}
												onClick={() => setDraft(current => ({ ...current, slot }))}
												className='h-11 w-full justify-center px-0 disabled:cursor-not-allowed disabled:line-through disabled:opacity-40'
											>
												{slot}
											</Chip>
										)
									})}
								</div>

								<p
									className={cn(
										'mt-3 text-[13px] tabular',
										startPast ? 'text-danger' : 'text-ink-2',
									)}
								>
									{startPast
										? 'Tanlangan vaqt o‘tib ketgan — boshqasini tanlang.'
										: `Kelish: ${arrival}`}
								</p>
							</Card>
						</section>

						<section className='space-y-2'>
							<SectionTitle>Davomiylik</SectionTitle>
							<Card>
								<div className='grid grid-cols-3 gap-2'>
									{BOOKING_DURATIONS.map(hours => (
										<Chip
											key={hours}
											active={draft.hours === hours}
											aria-pressed={draft.hours === hours}
											onClick={() => setDraft(current => ({ ...current, hours }))}
											className='h-11 w-full justify-center px-0'
										>
											{hours === 24 ? 'Sutka' : `${hours} soat`}
										</Chip>
									))}
								</div>
								<p className='mt-3 text-[13px] text-ink-2 tabular'>
									{parking.pricePerHour
										? `${formatUZS(parking.pricePerHour)} × ${draft.hours} soat = ${formatUZS(total)}`
										: 'Bu parking bepul'}
								</p>
							</Card>
						</section>

						<section className='space-y-2'>
							<SectionTitle>Joy</SectionTitle>
							<Card>
								<BookingBayPicker
									parking={parking}
									level={draft.level}
									bay={bay}
									heldBay={heldBay}
									disabled={full}
									onLevelChange={setLevel}
									onPick={picked => setDraft(current => ({ ...current, bay: picked }))}
								/>
							</Card>
						</section>
					</fieldset>

					<section className='space-y-2'>
						<SectionTitle>Mashina raqami</SectionTitle>
						<Card>
							{editingPlate ? (
								<div className='flex items-center gap-2'>
									<input
										value={plateDraft}
										onChange={event =>
											setPlateDraft(formatUzbekPlate(event.target.value))
										}
										placeholder='01 A 777 AA'
										aria-label='Mashina raqami'
										autoCapitalize='characters'
										autoComplete='off'
										spellCheck={false}
										className='h-11 min-w-0 flex-1 rounded-control border-[0.5px] border-hairline-strong bg-surface-2 px-3 font-mono text-[16px] font-bold uppercase tracking-wider text-ink outline-none focus-visible:border-accent'
									/>
									<Button
										variant='primary'
										disabled={normalizeUzbekPlate(plateDraft).length < 5}
										onClick={savePlate}
									>
										Saqlash
									</Button>
								</div>
							) : (
								<div className='flex items-center justify-between gap-3'>
									<UzLicensePlate plate={plate} size='sm' />
									<Button
										variant='secondary'
										size='sm'
										onClick={() => {
											setPlateDraft(formatUzbekPlate(plate))
											setPlateEditing(true)
										}}
									>
										O‘zgartirish
									</Button>
								</div>
							)}
							<p className='mt-3 text-[12px] leading-5 text-ink-3'>
								Shlagbaum {parking.plateRecognition ? 'raqam yoki QR orqali' : 'QR-kod orqali'}{' '}
								ochiladi. Joy kelganingizdan keyin {BOOKING_HOLD_MINUTES} daqiqa ushlab
								turiladi.
							</p>
						</Card>
					</section>

					{conflict && (
						<div role='status' className='rounded-card bg-warn-soft p-4'>
							<div className='flex items-start gap-3'>
								<CalendarClock className='mt-0.5 size-5 shrink-0 text-warn' />
								<div className='min-w-0 flex-1'>
									<p className='text-[15px] font-semibold text-ink'>
										Bu vaqtda sizda boshqa parking broni mavjud
									</p>
									<p className='mt-1 text-[13px] leading-5 text-ink-2 tabular'>
										{conflictParking?.name ?? 'Parking'} · {formatTime(conflict.startAt)}–
										{formatTime(conflict.endAt)}. Boshqa vaqtni tanlang yoki avvalgi bronni
										bekor qiling.
									</p>
								</div>
							</div>
							<Link
								href={reservationHref(conflict)}
								className='mt-3 flex h-11 items-center justify-center rounded-button bg-surface text-[14px] font-semibold text-ink'
							>
								Bronni ko‘rish
							</Link>
						</div>
					)}

					<Card variant='bare'>
						<button
							type='button'
							aria-expanded={infoOpen}
							onClick={() => setInfoOpen(open => !open)}
							className='flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left'
						>
							<span className='text-[15px] leading-[1.3] font-semibold text-ink'>
								Ko‘proq ma’lumot
							</span>
							<ChevronDown
								className={cn(
									'size-5 shrink-0 text-ink-3 transition-transform',
									infoOpen && 'rotate-180',
								)}
							/>
						</button>

						{infoOpen && (
							<div className='space-y-4 border-t-[0.5px] border-hairline px-4 py-4'>
								<div>
									<p className='text-[13px] font-medium text-ink-2'>Kirish va chiqish</p>
									<p className='mt-1 text-[14px] leading-5 text-ink'>
										{parking.entranceNote}
									</p>
								</div>

								<div>
									<p className='text-[13px] font-medium text-ink-2'>To‘lov usullari</p>
									<div className='mt-2 flex flex-wrap gap-1.5'>
										{parking.paymentMethods.map(method => (
											<span
												key={method}
												className='rounded-chip bg-surface-2 px-2.5 py-1 text-[12px] text-ink-2'
											>
												{method}
											</span>
										))}
									</div>
								</div>

								<div className='grid grid-cols-2 gap-2'>
									{[
										{ label: 'Sutka', value: parking.pricePerDay },
										{ label: 'Oy', value: parking.pricePerMonth },
									].map(tariff => (
										<div
											key={tariff.label}
											className='rounded-control bg-surface-2 px-3 py-2.5'
										>
											<p className='text-[12px] text-ink-2'>{tariff.label}</p>
											<p className='mt-0.5 text-[15px] font-semibold text-ink tabular'>
												{tariffLabel(parking, tariff.value)}
											</p>
										</div>
									))}
								</div>
							</div>
						)}
					</Card>
				</div>
			</div>

			<LiquidGlass
				radius={0}
				tint={0.55}
				className='fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md border-t border-hairline px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]'
			>
				<div className='flex items-center gap-3'>
					<div className='min-w-0 flex-1'>
						<p className='text-[20px] font-bold leading-6 text-ink tabular'>
							{total ? formatUZS(total) : 'Bepul'}
						</p>
						<p className='mt-0.5 truncate text-[12px] text-ink-2 tabular'>
							{bookingSummaryLabel(draft.hours, bay)}
						</p>
					</div>
					<Button
						variant='primary'
						size='lg'
						className='min-w-[148px]'
						disabled={blocked}
						onClick={confirm}
					>
						{cta}
					</Button>
				</div>
			</LiquidGlass>

			<Toast open={toast.open} message={toast.payload ?? ''} />
		</div>
	)
}
