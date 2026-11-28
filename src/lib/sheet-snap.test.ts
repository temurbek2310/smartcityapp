import { describe, expect, it } from 'vitest'

import {
	clampSheetHeight,
	resolveSnap,
	sheetVelocity,
	type DetentHeights,
} from '@/lib/sheet-snap'

const heights: DetentHeights = { peek: 148, half: 400, full: 760 }

describe('resolveSnap', () => {
	it('snaps to the nearest detent when released slowly', () => {
		expect(
			resolveSnap({ current: 'peek', currentPx: 170, velocityPxPerMs: 0, heights }),
		).toBe('peek')
		expect(
			resolveSnap({ current: 'peek', currentPx: 330, velocityPxPerMs: 0, heights }),
		).toBe('half')
		expect(
			resolveSnap({ current: 'half', currentPx: 700, velocityPxPerMs: 0, heights }),
		).toBe('full')
	})

	it('projects a slow drift to where the finger was heading', () => {
		expect(
			resolveSnap({ current: 'half', currentPx: 330, velocityPxPerMs: 0.4, heights }),
		).toBe('half')
		expect(
			resolveSnap({ current: 'peek', currentPx: 250, velocityPxPerMs: 0.4, heights }),
		).toBe('half')
	})

	it('moves one detent on a flick, in the direction of the flick', () => {
		expect(
			resolveSnap({ current: 'peek', currentPx: 160, velocityPxPerMs: 0.8, heights }),
		).toBe('half')
		expect(
			resolveSnap({ current: 'half', currentPx: 390, velocityPxPerMs: 0.8, heights }),
		).toBe('full')
		expect(
			resolveSnap({ current: 'full', currentPx: 740, velocityPxPerMs: -0.8, heights }),
		).toBe('half')
		expect(
			resolveSnap({ current: 'half', currentPx: 380, velocityPxPerMs: -0.8, heights }),
		).toBe('peek')
	})

	it('skips to the end on a very hard flick', () => {
		expect(
			resolveSnap({ current: 'peek', currentPx: 170, velocityPxPerMs: 2, heights }),
		).toBe('full')
		expect(
			resolveSnap({ current: 'full', currentPx: 700, velocityPxPerMs: -2, heights }),
		).toBe('peek')
	})

	it('never goes past the ends', () => {
		expect(
			resolveSnap({ current: 'full', currentPx: 760, velocityPxPerMs: 0.9, heights }),
		).toBe('full')
		expect(
			resolveSnap({ current: 'peek', currentPx: 148, velocityPxPerMs: -0.9, heights }),
		).toBe('peek')
	})
})

describe('clampSheetHeight', () => {
	it('holds the sheet between full and a little under peek', () => {
		expect(clampSheetHeight(900, heights)).toBe(760)
		expect(clampSheetHeight(10, heights)).toBe(124)
		expect(clampSheetHeight(300, heights)).toBe(300)
	})
})

describe('sheetVelocity', () => {
	it('is positive when the finger moves up', () => {
		expect(
			sheetVelocity([
				{ y: 500, t: 0 },
				{ y: 480, t: 20 },
				{ y: 440, t: 60 },
			]),
		).toBeCloseTo(1, 5)
	})

	it('is negative when the finger moves down and zero with no history', () => {
		expect(
			sheetVelocity([
				{ y: 400, t: 0 },
				{ y: 440, t: 40 },
			]),
		).toBeCloseTo(-1, 5)
		expect(sheetVelocity([{ y: 400, t: 0 }])).toBe(0)
		expect(sheetVelocity([])).toBe(0)
	})

	it('only looks at the recent window', () => {
		expect(
			sheetVelocity([
				{ y: 900, t: 0 },
				{ y: 300, t: 400 },
				{ y: 300, t: 440 },
				{ y: 300, t: 480 },
			]),
		).toBe(0)
	})
})
