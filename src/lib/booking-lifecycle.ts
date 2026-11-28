import type { ReservationStatus, SmartCityState } from '@/lib/types'

// What each parking reservation status means, and when a booking stops being
// live. (Queue tickets and service bookings, with their clock-driven
// transitions, are archived — see docs/FUTURE_FEATURES.md.)
//
// Parking's lifecycle is driven by physical events — entering and leaving the
// lot — and a booking whose hour has passed is still one the car may be about
// to enter, so there is deliberately no time-based reconciliation here.

const RESERVATION_LIVE: ReadonlySet<ReservationStatus> = new Set([
	'reserved',
	'active',
])

export function isReservationLive(status: ReservationStatus) {
	return RESERVATION_LIVE.has(status)
}

// How many bookings the customer still holds. Logout reads this: with no
// backend to restore them, a live booking signed out of would be a parking QR
// the car needs to leave the lot, gone for good.
export function liveBookingCount(state: Pick<SmartCityState, 'reservations'>) {
	return state.reservations.filter(item => isReservationLive(item.status)).length
}
