import { getParking } from '@/data/parkings'
import { formatDateTime, formatTime, formatUZS } from '@/lib/format'
import { reservationReference } from '@/lib/booking-qr'
import { destinationIdFrom } from '@/lib/navigation'
import { reservationHref } from '@/lib/reservation'
import { durationLabel } from '@/lib/service-slots'
import type { Reservation, SmartCityState } from '@/lib/types'

// The reservation list on /parking («Bronlarim»). V1 has one booking family,
// so this is a flat normalisation of Reservation into the few fields a card
// needs. (The three-store Booking Center — queue tickets and service
// bookings — is archived; see docs/FUTURE_FEATURES.md.)

export type BookingRowStatus = 'active' | 'upcoming' | 'done' | 'cancelled'

export type BookingRow = {
	id: string
	title: string
	subtitle: string
	// The human reference — what a person reads out or types — and what to
	// call it. Never the QR's contents; see lib/booking-qr.
	code: string
	codeLabel: string
	whenLabel: string
	status: BookingRowStatus
	statusLabel: string
	// The detail screen this row summarises — where tapping the card goes.
	href: string
	amountLabel: string
	// Where «Yo‘nalish» on this booking goes, resolved through the app's one
	// destination model. Absent when the lot has left the catalog.
	destinationId?: string
	// Whether cancelling this row actually cancels anything. Mirrors the guard
	// the store itself applies: only a booking the driver has not entered.
	cancellable: boolean
}

const STATUS_LABELS: Record<BookingRowStatus, string> = {
	active: 'Faol',
	upcoming: 'Kutilmoqda',
	done: 'Yakunlandi',
	cancelled: 'Bekor qilindi',
}

// Where a parking booking sits in the list's four states, and what to call
// it. Exported because /transport's destination-parking card has to name the
// same booking, and naming it a second way would mean the same reservation
// read «Kutilmoqda» in one place and something else on the route screen.
export function reservationRowStatus(
	status: Reservation['status'],
): BookingRowStatus {
	if (status === 'active') return 'active'
	if (status === 'reserved') return 'upcoming'
	return status === 'completed' ? 'done' : 'cancelled'
}

export function reservationStatusLabel(status: Reservation['status']) {
	return STATUS_LABELS[reservationRowStatus(status)]
}

function fromReservation(reservation: Reservation): BookingRow {
	const parking = getParking(reservation.parkingId)
	const status = reservationRowStatus(reservation.status)
	const reference = reservationReference(reservation)

	return {
		id: reservation.id,
		title: parking?.name ?? 'Parking',
		subtitle: `${durationLabel(reservation.durationHours * 60)} · ${formatTime(reservation.startAt)}–${formatTime(reservation.endAt)}`,
		// The full uuid is unreadable on a card; the tail is what a gate
		// operator would actually be read out.
		code: reference.value,
		codeLabel: reference.label,
		whenLabel: formatDateTime(reservation.startAt),
		status,
		statusLabel: STATUS_LABELS[status],
		// The same rule the reservation screen redirects by, so a card and a
		// deep link can never disagree about where a booking lives.
		href: reservationHref(reservation),
		amountLabel: formatUZS(reservation.finalTotal ?? reservation.estimatedTotal),
		destinationId:
			destinationIdFrom({ from: 'parking', parkingId: reservation.parkingId }) ??
			undefined,
		cancellable: reservation.status === 'reserved',
	}
}

export function bookingRows(state: Pick<SmartCityState, 'reservations'>) {
	// Live things first, then what has not started, then the rest — the order
	// someone opening the list is actually asking about. Array.sort is stable,
	// so the store's newest-first order holds within a group.
	const weight: Record<BookingRowStatus, number> = {
		active: 0,
		upcoming: 1,
		done: 2,
		cancelled: 3,
	}
	return state.reservations
		.map(fromReservation)
		.sort((a, b) => weight[a.status] - weight[b.status])
}

// «Faol» vs «Tarix». Live bookings land on active or upcoming and finished
// ones on done or cancelled, so the split is read off the row status alone.
export function isOpen(row: BookingRow) {
	return row.status === 'active' || row.status === 'upcoming'
}
