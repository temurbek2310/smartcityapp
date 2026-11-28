import { describe, expect, it } from 'vitest'

import {
	applyParkingFilter,
	initialMapState,
	mapReducer,
	type MapAction,
	type MapScreenState,
} from '@/lib/map-screen'

function run(actions: MapAction[], start: MapScreenState = initialMapState()) {
	return actions.reduce(mapReducer, start)
}

describe('initialMapState', () => {
	it('opens exploring, peeking', () => {
		const state = initialMapState()
		expect(state).toMatchObject({ mode: 'explore', detent: 'peek', destinationId: null })
	})

	it('opens straight into the route for a deep link', () => {
		const state = initialMapState({ destinationId: 'parking:amir-temur', originId: null })
		expect(state).toMatchObject({
			mode: 'route',
			detent: 'half',
			destinationId: 'parking:amir-temur',
			originId: 'me',
		})
	})
})

describe('explore ↔ selected', () => {
	it('selecting a lot previews it at half height', () => {
		const state = run([{ type: 'select-parking', id: 'amir-temur' }])
		expect(state).toMatchObject({
			mode: 'selected',
			detent: 'half',
			selectedParkingId: 'amir-temur',
		})
	})

	it('closing the preview returns to exploring', () => {
		const state = run([
			{ type: 'select-parking', id: 'amir-temur' },
			{ type: 'deselect' },
		])
		expect(state).toMatchObject({ mode: 'explore', selectedParkingId: null })
	})

	it('selecting another lot replaces the preview and drops any route', () => {
		const state = run([
			{ type: 'select-parking', id: 'a' },
			{ type: 'open-route', destinationId: 'parking:a' },
			{ type: 'select-parking', id: 'b' },
		])
		expect(state).toMatchObject({ mode: 'selected', selectedParkingId: 'b', destinationId: null })
	})
})

describe('route', () => {
	it('Marshrut from a preview routes to it and returns to the preview', () => {
		const routed = run([
			{ type: 'select-parking', id: 'a' },
			{ type: 'open-route', destinationId: 'parking:a' },
		])
		expect(routed).toMatchObject({ mode: 'route', destinationId: 'parking:a' })
		expect(mapReducer(routed, { type: 'clear-route' })).toMatchObject({
			mode: 'selected',
			selectedParkingId: 'a',
			destinationId: null,
		})
	})

	it('clearing a route that came from search returns to exploring', () => {
		const state = run([
			{ type: 'open-search' },
			{ type: 'pick-destination', destinationId: 'place:coffee-lab' },
			{ type: 'clear-route' },
		])
		expect(state).toMatchObject({ mode: 'explore', destinationId: null, selectedParkingId: null })
	})

	it('picking a parking in search also selects it', () => {
		const state = run([
			{ type: 'open-search' },
			{ type: 'pick-destination', destinationId: 'parking:amir-temur' },
		])
		expect(state).toMatchObject({
			mode: 'route',
			detent: 'half',
			selectedParkingId: 'amir-temur',
			query: '',
		})
	})
})

describe('search', () => {
	it('opens full height and closes back to where it came from', () => {
		const opened = run([
			{ type: 'select-parking', id: 'a' },
			{ type: 'open-search' },
			{ type: 'set-query', query: 'amir' },
		])
		expect(opened).toMatchObject({ mode: 'search', detent: 'full', query: 'amir' })
		expect(mapReducer(opened, { type: 'close-search' })).toMatchObject({
			mode: 'selected',
			detent: 'half',
			query: '',
		})
	})

	it('keeps the route when search is opened over it and dismissed', () => {
		const state = run([
			{ type: 'open-route', destinationId: 'parking:a' },
			{ type: 'open-search' },
			{ type: 'close-search' },
		])
		expect(state).toMatchObject({ mode: 'route', destinationId: 'parking:a' })
	})

	it('ignores a second open and a stray close', () => {
		const opened = mapReducer(initialMapState(), { type: 'open-search' })
		expect(mapReducer(opened, { type: 'open-search' })).toBe(opened)
		const explore = initialMapState()
		expect(mapReducer(explore, { type: 'close-search' })).toBe(explore)
	})
})

describe('applyParkingFilter', () => {
	const lots = [
		{ id: 'a', availableSpaces: 0, pricePerHour: 5000 },
		{ id: 'b', availableSpaces: 10, pricePerHour: 9000 },
		{ id: 'c', availableSpaces: 4, pricePerHour: 12000 },
		{ id: 'd', availableSpaces: 7, pricePerHour: 20000 },
	]

	it('keeps everything for «Barchasi»', () => {
		expect(applyParkingFilter(lots, 'all').map(l => l.id)).toEqual(['a', 'b', 'c', 'd'])
	})

	it('keeps lots with free bays for «Bo‘sh joy bor»', () => {
		expect(applyParkingFilter(lots, 'free').map(l => l.id)).toEqual(['b', 'c', 'd'])
	})

	it('keeps the cheaper half for «Arzon»', () => {
		expect(applyParkingFilter(lots, 'cheap').map(l => l.id)).toEqual(['a', 'b'])
		expect(applyParkingFilter([], 'cheap')).toEqual([])
	})
})
