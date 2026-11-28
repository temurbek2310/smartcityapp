import { describe, expect, it } from 'vitest'

import { PARKINGS } from '@/data/parkings'
import { PLACES } from '@/data/places'
import { initialState, USER_ACTIVITY_KEYS } from '@/lib/initial-state'

// A fresh install has to look like a fresh install: a new customer must not
// see an account someone else has already been using.
describe('a new customer starts with nothing of their own', () => {
	it.each(USER_ACTIVITY_KEYS)('has no %s', key => {
		expect(initialState[key]).toEqual([])
	})

	// The loop proves each listed store is empty, this proves the list still
	// names every store there is.
	it('lists every collection in the state', () => {
		const arrays = Object.entries(initialState)
			.filter(([, value]) => Array.isArray(value))
			.map(([key]) => key)
		expect(arrays.sort()).toEqual([...USER_ACTIVITY_KEYS].sort())
	})

	it('is signed out and has not been onboarded', () => {
		expect(initialState.user).toBeNull()
		expect(initialState.onboardingDone).toBe(false)
		expect(initialState.hydrated).toBe(false)
	})
})

// Emptying the account must not empty the shop.
describe('the catalogs survive an empty account', () => {
	it('still has parkings and places to go to', () => {
		expect(PARKINGS.length).toBeGreaterThan(0)
		expect(PLACES.length).toBeGreaterThan(0)
	})

	it('still has a price and a coordinate for every parking', () => {
		for (const parking of PARKINGS) {
			// Zero is a real tariff — the catalog has free lots.
			expect(parking.pricePerHour).toBeGreaterThanOrEqual(0)
			expect(Number.isFinite(parking.lat)).toBe(true)
			expect(Number.isFinite(parking.lng)).toBe(true)
		}
	})
})
