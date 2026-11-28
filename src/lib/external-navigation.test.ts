import { describe, expect, it } from 'vitest'

import { TASHKENT_CENTER } from '@/lib/geo'
import {
	externalNavigationDestination,
	externalNavigationHref,
	externalNavigationOrigin,
	resolveRouteEndpoint,
	supportsExternalNavigation,
} from '@/lib/route-endpoints'

// The hand-off to 2GIS: where a route leaves /transport, which used to leave
// it pointing somewhere else.

const coffeeLab = resolveRouteEndpoint('place:coffee-lab', TASHKENT_CENTER)!
const magicCity = resolveRouteEndpoint('magic-city', TASHKENT_CENTER)!
const gps = { lat: 41.3, lng: 69.25 }

const href = (mode: 'car', origin = gps) =>
	externalNavigationHref({ origin, destination: coffeeLab, mode })

const to = `/to/${coffeeLab.lng},${coffeeLab.lat}`

describe('2GIS route links', () => {
	it('uses 2GIS’s documented routeSearch link, longitude first', () => {
		expect(href('car')).toBe(
			`https://2gis.ru/routeSearch/rsType/car/from/${gps.lng},${gps.lat}${to}`,
		)
	})

	it('maps the car onto 2GIS’s own route type', () => {
		expect(href('car')).toContain('/rsType/car/')
		expect(supportsExternalNavigation('car')).toBe(true)
	})

	it('never points at Google Maps', () => {
		expect(href('car')).not.toMatch(/google/)
	})
})

describe('the origin 2GIS is given', () => {
	const me = resolveRouteEndpoint('me', TASHKENT_CENTER)!

	it('passes a real GPS fix', () => {
		const origin = externalNavigationOrigin({ ...me, ...gps }, true)
		expect(origin).toMatchObject(gps)
		expect(href('car', origin!)).toContain(`/from/${gps.lng},${gps.lat}/`)
	})

	it('omits the stand-in city centre so 2GIS uses the device location', () => {
		const origin = externalNavigationOrigin(me, false)
		expect(origin).toBeNull()
		const url = externalNavigationHref({ origin, destination: coffeeLab, mode: 'car' })
		expect(url).toBe(`https://2gis.ru/routeSearch/rsType/car${to}`)
		expect(url).not.toContain(`${TASHKENT_CENTER.lng},${TASHKENT_CENTER.lat}`)
	})

	it('passes a picked origin whether or not GPS is available', () => {
		expect(externalNavigationOrigin(magicCity, false)).toBe(magicCity)
	})

	it('never passes an approximate «me», even if told GPS is ready', () => {
		const approximate = resolveRouteEndpoint('me', null)!
		expect(externalNavigationOrigin(approximate, true)).toBeNull()
	})
})

describe('the destination 2GIS is given', () => {
	it('passes a real fix as «Mening joylashuvim»', () => {
		const me = resolveRouteEndpoint('me', gps)!
		expect(me.approximate).toBe(false)
		const url = externalNavigationHref({
			origin: magicCity,
			destination: externalNavigationDestination(me, true),
			mode: 'car',
		})
		expect(url).toContain(`/to/${gps.lng},${gps.lat}`)
	})

	it('builds no link to the city centre without a fix', () => {
		const me = resolveRouteEndpoint('me', null)!
		expect(externalNavigationDestination(me, false)).toBeNull()
		expect(externalNavigationDestination(me, true)).toBeNull()
		expect(
			externalNavigationHref({ origin: magicCity, destination: null, mode: 'car' }),
		).toBeNull()
	})

	it('passes a picked destination whether or not GPS is available', () => {
		expect(externalNavigationDestination(coffeeLab, false)).toBe(coffeeLab)
	})
})
