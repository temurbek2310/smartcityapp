import { describe, expect, it } from 'vitest'

import { PARKINGS } from '@/data/parkings'
import { firstFreeBay } from '@/lib/bay-map'
import { PARKING_NOW_SLOT, parkingBookingWindow } from '@/lib/parking-time'

import {
	BOOKING_DURATIONS,
	bookingDraftWindow,
	bookingSummaryLabel,
	bookingTotal,
	isSlotPast,
	makeBookingDraft,
	nearestAlternative,
	resolveBay,
} from './parking-booking'

const parking = (id: string) => PARKINGS.find(item => item.id === id)!
const tk = (value: string) => new Date(`${value}+05:00`)

// 24 Sep 2026, 13:10 in Tashkent — absolute, so every host zone agrees.
const NOW = tk('2026-09-24T13:10:00').getTime()

describe('makeBookingDraft', () => {
	const lot = parking('magic-city')

	it('opens on today, «Hozir», two hours and the first free bay', () => {
		const draft = makeBookingDraft(lot, NOW)
		expect(draft.dayKey).toBe('2026-09-24')
		expect(draft.days[0].label).toBe('Bugun')
		expect(draft.slot).toBe(PARKING_NOW_SLOT)
		expect(draft.hours).toBe(2)
		expect(draft.level).toBe(1)
		expect(draft.bay).toBe(firstFreeBay(lot, 1))
		expect(draft.bay).not.toBe('')
	})

	it('keeps a valid carried-in bay and level', () => {
		const free = firstFreeBay(lot, 2)!
		const draft = makeBookingDraft(lot, NOW, free, 2)
		expect(draft.level).toBe(2)
		expect(draft.bay).toBe(free)
	})

	it('falls back for a busy bay or an impossible level', () => {
		const draft = makeBookingDraft(lot, NOW, 'Z-99', 99)
		expect(draft.level).toBe(1)
		expect(draft.bay).toBe(firstFreeBay(lot, 1))
	})

	it('has no bay in a full lot', () => {
		expect(makeBookingDraft(parking('next-mall'), NOW).bay).toBe('')
	})
})

describe('bookingDraftWindow', () => {
	it('is the same window parking-time computes, on Tashkent time', () => {
		const draft = { ...makeBookingDraft(parking('magic-city'), NOW), slot: '18:00' }
		const window = bookingDraftWindow(draft)
		expect(window.startAt.toISOString()).toBe('2026-09-24T13:00:00.000Z')
		expect(window.endAt.toISOString()).toBe('2026-09-24T15:00:00.000Z')
		expect(window).toEqual(
			parkingBookingWindow({ dayKey: '2026-09-24', time: '18:00', hours: 2, now: NOW }),
		)
	})
})

describe('resolveBay', () => {
	const lot = parking('magic-city')

	it('keeps the picked bay', () => {
		expect(resolveBay(lot, { bay: 'A-03', level: 1 }, null)).toBe('A-03')
	})

	it('moves off a bay the customer already holds', () => {
		const next = resolveBay(lot, { bay: 'A-03', level: 1 }, 'A-03')
		expect(next).not.toBe('A-03')
		expect(next).toBe(firstFreeBay(lot, 1, ['A-03']) ?? '')
	})

	it('is empty when nothing is free', () => {
		expect(resolveBay(parking('next-mall'), { bay: '', level: 1 }, null)).toBe('')
	})
})

describe('bookingTotal', () => {
	it('is pricePerHour × hours', () => {
		const lot = parking('magic-city')
		for (const hours of BOOKING_DURATIONS) {
			expect(bookingTotal(lot, hours)).toBe(lot.pricePerHour * hours)
		}
	})
})

describe('isSlotPast', () => {
	it('flags earlier slots today and not later ones', () => {
		expect(isSlotPast('2026-09-24', '12:00', NOW)).toBe(true)
		expect(isSlotPast('2026-09-24', '13:00', NOW)).toBe(true)
		expect(isSlotPast('2026-09-24', '14:00', NOW)).toBe(false)
	})

	it('never flags «Hozir» or a later day', () => {
		expect(isSlotPast('2026-09-24', PARKING_NOW_SLOT, NOW)).toBe(false)
		expect(isSlotPast('2026-09-25', '11:30', NOW)).toBe(false)
	})

	it('treats a slot equal to now as gone', () => {
		expect(isSlotPast('2026-09-24', '13:00', tk('2026-09-24T13:00:00'))).toBe(true)
		expect(isSlotPast('2026-09-24', '13:00', tk('2026-09-24T12:59:59'))).toBe(false)
	})
})

describe('bookingSummaryLabel', () => {
	it('reads «2 soat • B-04»', () => {
		expect(bookingSummaryLabel(2, 'B-04')).toBe('2 soat • B-04')
		expect(bookingSummaryLabel(24, 'B-04')).toBe('Sutka • B-04')
		expect(bookingSummaryLabel(1, '')).toBe('1 soat')
	})
})

describe('nearestAlternative', () => {
	const full = parking('next-mall')

	it('picks the closest lot with room, not the first one', () => {
		const found = nearestAlternative(full, PARKINGS)
		expect(found).not.toBeNull()
		expect(found!.parking.availableSpaces).toBeGreaterThan(0)
		for (const other of PARKINGS) {
			if (other.id === full.id || other.availableSpaces <= 0) continue
			expect(found!.km).toBeLessThanOrEqual(
				nearestAlternative(full, [other])!.km + 1e-9,
			)
		}
	})

	it('skips full lots and itself', () => {
		const onlyFull = PARKINGS.map(item => ({ ...item, availableSpaces: 0 }))
		expect(nearestAlternative(full, onlyFull)).toBeNull()
		expect(nearestAlternative(full, [full])).toBeNull()
	})
})
