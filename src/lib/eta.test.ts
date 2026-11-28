import { describe, expect, it } from 'vitest'

import { estimateFuelCostUZS, estimateMinutesForMode } from './eta'

// Straight-line distance times a fixed speed. Deliberately an approximation —
// the UI says so — but the orderings below are what the screens present.
describe('estimateMinutesForMode', () => {
	it('takes longer on foot than by car for the same distance', () => {
		expect(estimateMinutesForMode(5, 'walk')).toBeGreaterThan(
			estimateMinutesForMode(5, 'car'),
		)
	})

	it('scales with distance', () => {
		expect(estimateMinutesForMode(10, 'car')).toBeGreaterThan(
			estimateMinutesForMode(1, 'car'),
		)
	})

	it('never returns zero, so a nearby destination still reads as a journey', () => {
		for (const mode of ['car', 'walk'] as const) {
			expect(estimateMinutesForMode(0.01, mode)).toBeGreaterThan(0)
		}
	})
})

describe('estimateFuelCostUZS', () => {
	it('charges more fuel for a longer drive', () => {
		expect(estimateFuelCostUZS(20)).toBeGreaterThan(estimateFuelCostUZS(2))
	})

	it('never returns a negative cost', () => {
		expect(estimateFuelCostUZS(0)).toBeGreaterThanOrEqual(0)
	})
})
