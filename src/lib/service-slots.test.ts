import { describe, expect, it } from 'vitest'

import { addDays, bookingDays, BOOKING_DAY_COUNT, durationLabel, slotInstant } from './service-slots'

// Every timestamp here is written with an explicit +05:00 so the expectations
// read as Tashkent wall clock and stay true whatever timezone the machine
// running the tests is set to.
const at = (value: string) => new Date(value)

const FRIDAY_NOON = at('2026-09-18T12:00:00+05:00')

describe('bookingDays', () => {
	it('offers today plus the rest of the week, named the way a customer would', () => {
		const days = bookingDays(FRIDAY_NOON)
		expect(days).toHaveLength(BOOKING_DAY_COUNT)
		expect(days[0]).toEqual({ key: '2026-09-18', label: 'Bugun' })
		expect(days[1]).toEqual({ key: '2026-09-19', label: 'Ertaga' })
		expect(days[2]).toEqual({ key: '2026-09-20', label: '20-sen' })
		expect(days.at(-1)?.key).toBe('2026-09-24')
	})

	it('reads the day from Tashkent, not from UTC', () => {
		// 21:00 UTC is already the next morning in Tashkent.
		expect(bookingDays(at('2026-09-18T21:00:00Z'))[0].key).toBe('2026-09-19')
	})

	it('honours an explicit count and never returns an empty rail', () => {
		expect(bookingDays(FRIDAY_NOON, 4)).toHaveLength(4)
		expect(bookingDays(FRIDAY_NOON, 0)).toHaveLength(1)
	})
})

describe('slotInstant / addDays', () => {
	it('resolves a wall-clock time on a Tashkent day', () => {
		expect(slotInstant('2026-09-18', '12:30').toISOString()).toBe('2026-09-18T07:30:00.000Z')
	})

	it('adds calendar days across a month end', () => {
		expect(addDays('2026-09-30', 1)).toBe('2026-10-01')
	})
})

describe('durationLabel', () => {
	it('writes decimals with a comma', () => {
		expect(durationLabel(60)).toBe('1 soat')
		expect(durationLabel(90)).toBe('1,5 soat')
		expect(durationLabel(120)).toBe('2 soat')
	})
})
