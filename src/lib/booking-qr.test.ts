import { describe, expect, it } from 'vitest'

import {
	bookingQrPayload,
	parseBookingQrPayload,
	reservationQrPayload,
	reservationReference,
} from './booking-qr'
import type { Reservation } from '@/lib/types'

const reservation = (patch: Partial<Reservation> = {}): Reservation => ({
	id: 'res-123',
	parkingId: 'magic-city',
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

describe('bookingQrPayload', () => {
	it('encodes a reservation by its stable id', () => {
		expect(reservationQrPayload(reservation())).toBe('SMARTCITY:v1:reservation:res-123')
	})

	it('is deterministic — the same booking draws the same QR every time', () => {
		expect(reservationQrPayload(reservation())).toBe(reservationQrPayload(reservation()))
		// A JSON round trip is what localStorage hydration does to a booking.
		const hydrated = JSON.parse(JSON.stringify(reservation())) as Reservation
		expect(reservationQrPayload(hydrated)).toBe(reservationQrPayload(reservation()))
	})

	it('gives two bookings two QRs', () => {
		expect(reservationQrPayload(reservation({ id: 'res-1' }))).not.toBe(
			reservationQrPayload(reservation({ id: 'res-2' })),
		)
	})

	it('keeps the QR through a status change (entry and exit share one payload)', () => {
		const live = reservationQrPayload(reservation())
		for (const status of ['active', 'completed', 'cancelled'] as const) {
			expect(reservationQrPayload(reservation({ status }))).toBe(live)
		}
	})

	it('draws no QR for an id it cannot encode, rather than a stand-in', () => {
		expect(bookingQrPayload({ type: 'reservation', id: '' })).toBeNull()
		expect(bookingQrPayload({ type: 'reservation', id: 'a:b' })).toBeNull()
		expect(bookingQrPayload({ type: 'parking' as never, id: 'res-123' })).toBeNull()
	})

	it('encodes nothing about the customer', () => {
		const payload = reservationQrPayload(reservation())!
		expect(payload).not.toContain('+998')
		expect(payload).not.toContain('777')
		expect(payload).not.toContain('magic-city')
	})
})

describe('parseBookingQrPayload', () => {
	it.each([
		['SMARTCITY:v1:reservation:res-123', 'reservation', 'res-123'],
		// Reserved for the archived queue / service families.
		['SMARTCITY:v1:queue:queue-456', 'queue', 'queue-456'],
		['SMARTCITY:v1:booking:booking-789', 'booking', 'booking-789'],
		[
			'SMARTCITY:v1:reservation:booking-3f2a8c1e-9b7d-4e2f-a1c3-5d6e7f8a9b0c',
			'reservation',
			'booking-3f2a8c1e-9b7d-4e2f-a1c3-5d6e7f8a9b0c',
		],
	])('reads %s', (payload, type, id) => {
		expect(parseBookingQrPayload(payload)).toEqual({ version: 'v1', type, id })
	})

	it('round-trips every generated payload', () => {
		const payload = reservationQrPayload(reservation())
		expect(bookingQrPayload(parseBookingQrPayload(payload)!)).toBe(payload)
	})

	it('tolerates the trailing newline scanners add', () => {
		expect(parseBookingQrPayload('SMARTCITY:v1:reservation:res-123\n')?.id).toBe('res-123')
	})

	it.each([
		['empty string', ''],
		['random text', 'hello world'],
		['a URL', 'https://example.com/booking/1'],
		['wrong prefix', 'CITYGO:v1:reservation:res-123'],
		['lower-case prefix', 'smartcity:v1:reservation:res-123'],
		['missing id', 'SMARTCITY:v1:reservation:'],
		['missing id segment', 'SMARTCITY:v1:reservation'],
		['unknown type', 'SMARTCITY:v1:table:res-123'],
		['unknown version', 'SMARTCITY:v2:reservation:res-123'],
		['unversioned', 'SMARTCITY:reservation:res-123'],
		['extra segment', 'SMARTCITY:v1:reservation:res-123:extra'],
		['doubled separator', 'SMARTCITY::v1:reservation:res-123'],
		['wrong separator', 'SMARTCITY/v1/reservation/res-123'],
		['legacy parking', 'SMARTCITY:res-123'],
		['legacy exit', 'SMARTCITY:EXIT:res-123'],
	])('refuses %s without throwing', (_, payload) => {
		expect(parseBookingQrPayload(payload)).toBeNull()
	})

	it.each([null, undefined, 42, {}, []])('refuses a non-string %p', value => {
		expect(parseBookingQrPayload(value)).toBeNull()
	})
})

// The QR is machine identity; the code on screen is for people. Neither is
// derived from the other.
describe('display-code independence', () => {
	it('identifies a parking booking by reservation, not by lot or bay', () => {
		const parked = reservation({ id: 'A', parkingId: 'magic-city' })
		expect(reservationQrPayload(parked)).toBe('SMARTCITY:v1:reservation:A')
		expect(reservationQrPayload(reservation({ id: 'A', parkingId: 'amir-temur' }))).toBe(
			reservationQrPayload(parked),
		)
		expect(reservationReference(reservation({ id: 'booking-abcdef12' }))).toEqual({
			label: 'Bron kodi',
			value: 'ABCDEF12',
		})
	})
})
