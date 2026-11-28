import { describe, expect, it } from 'vitest'

import { DEMO_DESTINATIONS } from '@/data/destinations'
import { PARKINGS } from '@/data/parkings'
import { PLACES } from '@/data/places'
import { clearAccountStorage } from '@/lib/account-storage'
import { bayMap, isBaySelectable } from '@/lib/bay-map'
import { distanceKm, TASHKENT_CENTER } from '@/lib/geo'
import { buildMapObjects, inMapCategory, mapObjectKey } from '@/lib/map-objects'
import { estimateMinutesForMode } from '@/lib/eta'
import {
	externalNavigationDestination,
	externalNavigationHref,
	externalNavigationOrigin,
	resolveRouteEndpoint,
} from '@/lib/route-endpoints'

describe('parity catalogs and map results', () => {
	it('includes the missing catalogs and Andijon', () => {
		expect(PLACES.length).toBeGreaterThanOrEqual(18)
		expect(PARKINGS.filter(parking => parking.city === 'Toshkent')).toHaveLength(8)
		expect(PARKINGS.some(parking => parking.city === 'Andijon')).toBe(true)
		for (const record of PLACES) {
			if (record.parkingId) expect(PARKINGS.some(parking => parking.id === record.parkingId)).toBe(true)
		}
	})

	it('keeps every catalog object available beyond the first twelve cards', () => {
		const all = buildMapObjects({ parkings: PARKINGS })
		expect(all.length).toBeGreaterThan(12)
		expect(new Set(all.map(mapObjectKey)).size).toBe(all.length)
		for (const category of ['place', 'parking'] as const) {
			expect(buildMapObjects({ parkings: PARKINGS, category }))
				.toEqual(all.filter(object => inMapCategory(object, category)))
		}
	})

	it('keeps no two places on the same point', () => {
		const points = PLACES.map(place => `${place.lat},${place.lng}`)
		expect(new Set(points).size).toBe(points.length)
	})

	it('searches names and addresses', () => {
		const objects = buildMapObjects({ parkings: PARKINGS, query: 'humo' })
		expect(objects.some(object => object.kind === 'place')).toBe(true)
		expect(objects.some(object => object.kind === 'parking')).toBe(true)
		expect(buildMapObjects({ parkings: PARKINGS, query: 'no-such-location' })).toEqual([])
	})
})

describe('route endpoints', () => {
	it('resolves every destination choice', () => {
		for (const item of DEMO_DESTINATIONS) expect(resolveRouteEndpoint(item.id, TASHKENT_CENTER)?.title).toBe(item.title)
	})

	// «Uy» and «Ish» were a saved address book belonging to nobody, offered to
	// a customer who had saved neither. What is left is public landmarks and
	// the driver's own live position.
	it('offers no pre-saved home or work address', () => {
		expect(DEMO_DESTINATIONS.map(item => item.id)).not.toContain('home')
		expect(DEMO_DESTINATIONS.map(item => item.id)).not.toContain('work')
		expect(resolveRouteEndpoint('home', TASHKENT_CENTER)).toBeNull()
		expect(resolveRouteEndpoint('work', TASHKENT_CENTER)).toBeNull()
	})
	it('keeps GPS as the destination after swapping with the default route', () => {
		const from = resolveRouteEndpoint('me', TASHKENT_CENTER)!
		const to = resolveRouteEndpoint('magic-city', TASHKENT_CENTER)!
		const reversedFrom = resolveRouteEndpoint(to.id, TASHKENT_CENTER)!
		const reversedTo = resolveRouteEndpoint(from.id, TASHKENT_CENTER)!
		expect(reversedFrom).toEqual(to)
		expect(reversedTo).toEqual(from)
		expect(distanceKm(from, to)).toBeCloseTo(distanceKm(reversedFrom, reversedTo))
		expect(estimateMinutesForMode(distanceKm(from, to), 'car')).toBeGreaterThan(3)
	})
	it('routes every map object to its own point rather than its linked parking', () => {
		for (const object of buildMapObjects({ parkings: PARKINGS })) {
			const point = resolveRouteEndpoint(mapObjectKey(object), TASHKENT_CENTER)!
			expect(point.title).toBe(object.title)
			expect([point.lat, point.lng]).toEqual([object.lat, object.lng])
		}
	})
	it('preserves named parkings outside the address book when swapped', () => {
		const parking = PARKINGS.find(item => item.id === 'bukhara-center') ?? PARKINGS.find(item => item.city === 'Buxoro')!
		const point = resolveRouteEndpoint(`parking:${parking.id}`, TASHKENT_CENTER)!
		expect(point.parkingId).toBe(parking.id)
		expect(point.lat).toBe(parking.lat)
		expect(resolveRouteEndpoint('parking:missing', TASHKENT_CENTER)).toBeNull()
	})
	it('sends both picked endpoints and the car route type to 2GIS when GPS is real', () => {
		const gps = { lat: 41.29, lng: 69.24 }
		const from = resolveRouteEndpoint('magic-city', gps)!
		const to = resolveRouteEndpoint('me', gps)!
		expect(externalNavigationHref({
			origin: externalNavigationOrigin(from, true),
			destination: externalNavigationDestination(to, true),
			mode: 'car',
		})).toBe(
			`https://2gis.ru/routeSearch/rsType/car/from/${from.lng},${from.lat}/to/${gps.lng},${gps.lat}`,
		)
	})
	it('never sends the city centre to 2GIS as «Mening joylashuvim» after a swap', () => {
		// Swapped: Magic City → me, with no fix. 'me' falls back to the centre
		// for the in-app demo only, flagged approximate.
		const from = resolveRouteEndpoint('magic-city', null)!
		const to = resolveRouteEndpoint('me', null)!
		expect(to.approximate).toBe(true)
		expect([to.lat, to.lng]).toEqual([TASHKENT_CENTER.lat, TASHKENT_CENTER.lng])
		const destination = externalNavigationDestination(to, false)
		expect(destination).toBeNull()
		const url = externalNavigationHref({ origin: externalNavigationOrigin(from, false), destination, mode: 'car' })
		expect(url).toBeNull()
	})
})

describe('parking floor totals', () => {
	it.each(PARKINGS)('preserves all spaces across the levels of $name', parking => {
		const floors = Array.from({ length: parking.levels }, (_, index) => bayMap(parking, index + 1).bays)
		expect(floors.flat()).toHaveLength(parking.totalSpaces)
		expect(floors.flat().filter(bay => isBaySelectable(bay.state))).toHaveLength(parking.availableSpaces)
	})
	it('does not invent a floor or a minimum of six spaces', () => {
		const parking = { ...PARKINGS[0], levels: 1, totalSpaces: 2, availableSpaces: 1 }
		expect(bayMap(parking, 1).bays).toHaveLength(2)
		expect(bayMap(parking, 0).bays).toEqual([])
		expect(bayMap(parking, 2).bays).toEqual([])
	})
})

describe('account deletion', () => {
	it('clears booking metadata and saved places without clearing unrelated storage', () => {
		const data = new Map([
			['smartcity-v1', '{}'], ['smartcity-mvp-v1', '{}'], ['citygoo-place-favorites', '["coffee-lab"]'],
			['smartcity-parking-meta-r1', '{"bay":"A-01"}'], ['citygoo-map-layers', '{}'],
			['another-app', 'keep'],
		])
		const storage: Storage = {
			get length() { return data.size }, key: index => [...data.keys()][index] ?? null,
			getItem: key => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value) },
			removeItem: key => { data.delete(key) }, clear: () => data.clear(),
		}
		clearAccountStorage(storage)
		// Nothing of this account's is left, not even an empty list: the saved
		// places key used to be rewritten as '[]' to stop a sample favorite
		// reappearing, and there is no sample favorite any more.
		expect([...data.entries()]).toEqual([['another-app', 'keep']])
	})
})
