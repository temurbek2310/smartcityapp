import { describe, expect, it } from 'vitest'

import { DEFAULT_TRANSPORT_MODE, isTransportMode, TRANSPORT_MODES } from './transport'

describe('TRANSPORT_MODES', () => {
	it('carries no travel time of its own', () => {
		// Durations belong to a route, so they come from the route (or lib/eta
		// against a real destination) instead of living on the mode.
		for (const mode of TRANSPORT_MODES) expect(mode).not.toHaveProperty('time')
	})

	it('is car only in V1, and that is the default', () => {
		expect(TRANSPORT_MODES.map(mode => mode.id)).toEqual(['car'])
		expect(DEFAULT_TRANSPORT_MODE).toBe('car')
		expect(isTransportMode('car')).toBe(true)
	})

	it('rejects anything else a URL might carry, archived modes included', () => {
		for (const value of [null, '', 'bus', 'CAR', 'walking', 'walk', 'metro', 'scooter'])
			expect(isTransportMode(value)).toBe(false)
	})
})
