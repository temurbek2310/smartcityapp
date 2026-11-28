import { describe, expect, it } from 'vitest'

import { activeNavTab, isNavHidden } from '@/lib/nav-visibility'

describe('isNavHidden', () => {
	it.each([
		'/parking/arena',
		'/reservation/r-1',
		'/session/r-1',
		'/receipt/r-1',
		'/welcome',
		'/welcome?next=%2Fmap',
	])('hides the dock on %s', path => {
		expect(isNavHidden(path)).toBe(true)
	})

	it.each(['/map', '/map?parkingId=arena', '/parking', '/profile'])(
		'shows the dock on %s',
		path => {
			expect(isNavHidden(path)).toBe(false)
		},
	)

	it('does not hide on a bare focused prefix or unknown input', () => {
		expect(isNavHidden('/parking/')).toBe(false)
		expect(isNavHidden(null)).toBe(false)
		expect(isNavHidden(undefined)).toBe(false)
	})
})

describe('activeNavTab', () => {
	it('maps every path to one of the three tabs', () => {
		expect(activeNavTab('/map')).toBe('map')
		expect(activeNavTab('/transport')).toBe('map')
		expect(activeNavTab('/parking')).toBe('bookings')
		expect(activeNavTab('/parking/arena')).toBe('bookings')
		expect(activeNavTab('/reservation/r-1')).toBe('bookings')
		expect(activeNavTab('/profile')).toBe('profile')
		expect(activeNavTab('/elsewhere')).toBeNull()
	})
})
