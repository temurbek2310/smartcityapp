import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
	ACTION_LABELS,
	ARRIVAL_WINDOW_MINUTES,
	ARRIVAL_WINDOW_MS,
	arrivalStage,
	reservationJourney,
} from '@/lib/booking-journey'
import { routeHref } from '@/lib/navigation'

// Fixed clocks only: every case names its own `now` relative to one start.
const START = '2026-09-23T14:00:00.000Z'
const startMs = Date.parse(START)
const minutes = (value: number) => value * 60_000
const at = (offsetMinutes: number) => startMs + minutes(offsetMinutes)

const dest = { hasDestination: true }
const noDest = { hasDestination: false }

describe('arrival window', () => {
	it('is one named 30-minute constant', () => {
		expect(ARRIVAL_WINDOW_MINUTES).toBe(30)
		expect(ARRIVAL_WINDOW_MS).toBe(minutes(30))
	})

	it('is upcoming before the window, arrival from the threshold on', () => {
		expect(arrivalStage(START, at(-120))).toBe('upcoming')
		expect(arrivalStage(START, at(-30) - 1)).toBe('upcoming')
		expect(arrivalStage(START, at(-30))).toBe('arrival')
		expect(arrivalStage(START, at(-20))).toBe('arrival')
		// Late is still arriving; closing the window is the lifecycle's job.
		expect(arrivalStage(START, at(10))).toBe('arrival')
	})

	it('reads nothing from a missing or invalid time', () => {
		expect(arrivalStage(undefined, at(0))).toBeNull()
		expect(arrivalStage('not a date', at(0))).toBeNull()
		expect(arrivalStage(START, null)).toBeNull()
	})

	it('honours the offset a stored instant carries', () => {
		// 19:00 Tashkent is 14:00Z — the same instant as START.
		expect(arrivalStage('2026-09-23T19:00:00.000+05:00', at(-20))).toBe(
			'arrival',
		)
	})
})

describe('parking', () => {
	const reserved = { status: 'reserved' as const, startAt: START }

	it('A: two hours early leads with Yo‘nalish, entry only secondary', () => {
		const journey = reservationJourney(reserved, at(-120), dest)
		expect(journey.stage).toBe('upcoming')
		expect(journey.primary).toBe('directions')
		expect(journey.secondary).toEqual(['enter', 'share', 'cancel'])
	})

	it('B: twenty minutes before leads with Parkingga kirish', () => {
		const journey = reservationJourney(reserved, at(-20), dest)
		expect(journey.stage).toBe('arrival')
		expect(journey.primary).toBe('enter')
		expect(journey.secondary).toEqual(['directions', 'share', 'cancel'])
	})

	it('switches exactly at the threshold', () => {
		expect(reservationJourney(reserved, at(-30) - 1, dest).primary).toBe(
			'directions',
		)
		expect(reservationJourney(reserved, at(-30), dest).primary).toBe('enter')
	})

	it('C: active leads with Parkingdan chiqish', () => {
		const journey = reservationJourney(
			{ status: 'active', startAt: START },
			at(60),
			dest,
		)
		expect(journey.stage).toBe('active')
		expect(journey.primary).toBe('exit')
		expect(journey.secondary).toEqual(['extend', 'directions', 'share'])
		expect(journey.secondary).not.toContain('cancel')
	})

	it('D: completed offers the receipt and no entry or exit', () => {
		const journey = reservationJourney(
			{ status: 'completed', startAt: START },
			at(0),
			dest,
		)
		expect(journey.stage).toBe('completed')
		expect(journey.primary).toBe('receipt')
		expect(journey.secondary).not.toContain('enter')
		expect(journey.secondary).not.toContain('exit')
	})

	it('E: cancelled has no operational action at all', () => {
		const journey = reservationJourney(
			{ status: 'cancelled', startAt: START },
			at(-20),
			dest,
		)
		expect(journey.stage).toBe('cancelled')
		expect(journey.primary).toBeNull()
		expect(journey.secondary).toEqual([])
	})

	it('falls back to the status while the clock is unknown or the time is bad', () => {
		for (const journey of [
			reservationJourney(reserved, null, dest),
			reservationJourney({ status: 'reserved', startAt: 'bad' }, at(0), dest),
		]) {
			expect(journey.stage).toBe('upcoming')
			expect(journey.basis).toBe('status')
			expect(journey.primary).toBe('directions')
		}
	})

	it('promotes entry when there is nowhere to route to', () => {
		expect(reservationJourney(reserved, at(-120), noDest).primary).toBe('enter')
	})

	it('names entry and exit plainly', () => {
		expect(ACTION_LABELS.enter).toBe('Parkingga kirish')
		expect(ACTION_LABELS.exit).toBe('Parkingdan chiqish')
		expect(ACTION_LABELS.directions).toBe('Yo‘nalish')
	})
})

describe('Yo‘nalish', () => {
	it('still routes straight to /transport', () => {
		expect(routeHref({ destinationId: 'parking:x', mode: 'car' })).toMatch(
			/^\/transport\?/,
		)
	})

	it('goes through useDirections on the reservation page, with no sheet', () => {
		const root = process.cwd()
		for (const file of [
			'src/app/(app)/reservation/[id]/page.tsx',
		]) {
			const source = readFileSync(join(root, file), 'utf8')
			expect(source).toContain('useDirections')
			expect(source).not.toMatch(/DirectionsSheet|Marshrutni ko/)
		}
	})
})
