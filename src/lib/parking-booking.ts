import { bayMap, firstFreeBay, isBaySelectable } from '@/lib/bay-map'
import { distanceKm } from '@/lib/geo'
import {
	isParkingStartPast,
	PARKING_NOW_SLOT,
	parkingBookingDays,
	parkingBookingWindow,
	parkingStartInstant,
} from '@/lib/parking-time'
import type { BookingDay } from '@/lib/service-slots'
import type { DateLike } from '@/lib/tashkent-time'
import type { Parking } from '@/lib/types'

// The booking form's rules, kept out of the page so they can be tested. This
// is the logic that used to live inside ParkingBookingSheet, unchanged in
// behaviour: every instant comes from lib/parking-time (Asia/Tashkent), never
// from the device's own calendar, and the price is the same
// pricePerHour × hours the reservation store derives estimatedTotal from.

// The durations the form offers. 24 is «Sutka».
export const BOOKING_DURATIONS = [1, 2, 3, 4, 6, 24] as const
export const DEFAULT_BOOKING_HOURS = 2

// How long the lot holds the bay after the booked start.
export const BOOKING_HOLD_MINUTES = 15

export type ParkingBookingDraft = {
	parkingId: string
	// A Tashkent calendar day key, one of `days`.
	dayKey: string
	days: BookingDay[]
	// «Hozir» or an HH:mm from PARKING_ARRIVAL_SLOTS.
	slot: string
	hours: number
	// What the customer picked. `resolveBay` decides what is actually booked.
	bay: string
	level: number
	// When the form opened. Day chips and «Hozir» are read against it so they
	// hold still; confirm re-reads the clock.
	now: number
}

export function makeBookingDraft(
	parking: Parking,
	now: number,
	initialBay?: string | null,
	initialLevel?: number,
): ParkingBookingDraft {
	const days = parkingBookingDays(now)
	const level =
		initialLevel &&
		Number.isInteger(initialLevel) &&
		initialLevel > 0 &&
		initialLevel <= parking.levels
			? initialLevel
			: 1
	const candidate = bayMap(parking, level).bays.find(bay => bay.id === initialBay)

	return {
		parkingId: parking.id,
		dayKey: days[0].key,
		days,
		slot: PARKING_NOW_SLOT,
		hours: DEFAULT_BOOKING_HOURS,
		level,
		bay:
			candidate && isBaySelectable(candidate.state)
				? candidate.id
				: (firstFreeBay(parking, level) ?? ''),
		now,
	}
}

// The window this draft occupies, on Tashkent's clock.
export function bookingDraftWindow(
	draft: ParkingBookingDraft,
	now: number = draft.now,
) {
	return parkingBookingWindow({
		dayKey: draft.dayKey,
		time: draft.slot,
		hours: draft.hours,
		now,
	})
}

// The bay the booking will actually use. Derived rather than stored, because
// the held bay arrives from storage a tick after the draft is built: the floor
// plan marks it «yours» and refuses to select it, so a draft left sitting on
// one would offer a bay its own confirm rejects.
export function resolveBay(
	parking: Parking,
	draft: Pick<ParkingBookingDraft, 'bay' | 'level'>,
	heldBay: string | null,
) {
	if (draft.bay && draft.bay !== heldBay) return draft.bay
	return firstFreeBay(parking, draft.level, heldBay ? [heldBay] : []) ?? ''
}

export function bookingTotal(parking: Parking, hours: number) {
	return parking.pricePerHour * hours
}

// Whether an arrival slot on the draft's day has already gone by, read against
// `now`. «Hozir» is the next quarter-hour at least 15 minutes away, so it is
// never past; a slot on a later day never is either.
export function isSlotPast(
	dayKey: string,
	slot: string,
	now: DateLike,
) {
	if (slot === PARKING_NOW_SLOT) return false
	return isParkingStartPast(
		parkingStartInstant({ dayKey, time: slot, now }),
		now,
	)
}

// «2 soat • B-04»
export function bookingSummaryLabel(hours: number, bay: string) {
	const duration = hours === 24 ? 'Sutka' : `${hours} soat`
	return bay ? `${duration} • ${bay}` : duration
}

// The closest lot to this one that still has room. Distance is from this lot,
// not from the customer: someone who wanted here wants to be near here.
export function nearestAlternative(
	parking: Parking,
	candidates: readonly Parking[],
) {
	let best: { parking: Parking; km: number } | null = null
	for (const candidate of candidates) {
		if (candidate.id === parking.id || candidate.availableSpaces <= 0) continue
		const km = distanceKm(parking, candidate)
		if (!best || km < best.km) best = { parking: candidate, km }
	}
	return best
}
