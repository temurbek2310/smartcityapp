import { describe, expect, it } from 'vitest'

import { bookingRows, isOpen, reservationStatusLabel } from './bookings'
import type { Reservation } from '@/lib/types'

const reservation = (patch: Partial<Reservation> = {}): Reservation => ({
	id: 'r1',
	parkingId: 'amir-temur',
	userPhone: '+998901234567',
	vehiclePlate: '01 A 777 AA',
	startAt: '2026-09-11T06:30:00.000Z',
	endAt: '2026-09-11T08:30:00.000Z',
	durationHours: 2,
	pricePerHour: 12000,
	estimatedTotal: 24000,
	status: 'reserved',
	createdAt: '2026-09-11T05:00:00.000Z',
	...patch,
})

describe('bookingRows', () => {
	it('orders live things first, then not-yet-started, then the rest', () => {
		const rows = bookingRows({
			reservations: [
				reservation({ id: 'done', status: 'completed' }),
				reservation({ id: 'live', status: 'active' }),
				reservation({ id: 'soon', status: 'reserved' }),
			],
		})
		expect(rows.map(r => r.id)).toEqual(['live', 'soon', 'done'])
	})

	it('shortens the reservation id rather than printing a raw uuid', () => {
		const [row] = bookingRows({
			reservations: [reservation({ id: 'booking-abcdef12345678' })],
		})
		expect(row.code).toBe('12345678')
	})

	it('bills the final total once one exists', () => {
		const [row] = bookingRows({
			reservations: [reservation({ status: 'completed', finalTotal: 36000 })],
		})
		// Escaped deliberately: an invisible U+00A0 in a test literal is
		// impossible to tell from a plain space when the assertion fails.
		expect(row.amountLabel).toBe('36 000 soʻm')
	})

	it('gives every row something to open', () => {
		const [row] = bookingRows({ reservations: [reservation()] })
		expect(row.href).toBeTruthy()
	})

	it('only lets a parking booking be cancelled before the driver enters', () => {
		const [reserved] = bookingRows({ reservations: [reservation()] })
		expect(reserved.cancellable).toBe(true)

		// An entered session is ended by leaving the lot, not by cancelling.
		const [active] = bookingRows({ reservations: [reservation({ status: 'active' })] })
		expect(active.cancellable).toBe(false)
		expect(active.href).toBe('/reservation/r1')
	})

	it.each([['completed' as const], ['cancelled' as const]])(
		'offers no cancel on a %s booking',
		status => {
			const [row] = bookingRows({ reservations: [reservation({ status })] })
			expect(row.cancellable).toBe(false)
		},
	)

	it('writes a fractional parking duration with the Uzbek decimal comma', () => {
		const [row] = bookingRows({ reservations: [reservation({ durationHours: 1.5 })] })
		expect(row.subtitle.startsWith('1,5 soat · ')).toBe(true)
	})

	it('returns nothing for an empty registry', () => {
		expect(bookingRows({ reservations: [] })).toEqual([])
	})
})

describe('isOpen', () => {
	it('treats active and upcoming as open, done and cancelled as history', () => {
		const rows = bookingRows({
			reservations: [
				reservation({ id: 'a', status: 'active' }),
				reservation({ id: 'b', status: 'reserved' }),
				reservation({ id: 'c', status: 'completed' }),
				reservation({ id: 'd', status: 'cancelled' }),
			],
		})
		expect(rows.filter(isOpen).map(r => r.id)).toEqual(['a', 'b'])
	})
})

describe('reservationStatusLabel', () => {
	it('names every status', () => {
		expect(reservationStatusLabel('reserved')).toBe('Kutilmoqda')
		expect(reservationStatusLabel('active')).toBe('Faol')
		expect(reservationStatusLabel('completed')).toBe('Yakunlandi')
		expect(reservationStatusLabel('cancelled')).toBe('Bekor qilindi')
	})
})
