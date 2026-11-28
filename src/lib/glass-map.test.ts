import { describe, expect, it } from 'vitest'

import { buildDisplacementMap } from './glass-map'

function px(data: Uint8ClampedArray, w: number, x: number, y: number) {
	const i = (y * w + x) * 4
	return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] }
}

describe('buildDisplacementMap', () => {
	const W = 100
	const H = 60
	const map = buildDisplacementMap({ width: W, height: H, radius: 20 })

	it('returns an opaque RGBA buffer of the right size', () => {
		expect(map.length).toBe(W * H * 4)
		expect(px(map, W, 3, 3).a).toBe(255)
	})

	it('leaves the interior undisplaced (128 = neutral)', () => {
		expect(px(map, W, 50, 30)).toMatchObject({ r: 128, g: 128 })
	})

	it('displaces outward along the normal at each straight edge', () => {
		const left = px(map, W, 0, 30)
		const right = px(map, W, W - 1, 30)
		const top = px(map, W, 50, 0)
		const bottom = px(map, W, 50, H - 1)
		expect(left.r).toBeLessThan(128)
		expect(right.r).toBeGreaterThan(128)
		expect(top.g).toBeLessThan(128)
		expect(bottom.g).toBeGreaterThan(128)
		// x edges don't push in y and vice versa.
		expect(left.g).toBe(128)
		expect(top.r).toBe(128)
	})

	it('eases off toward the interior', () => {
		const edge = Math.abs(px(map, W, 0, 30).r - 128)
		const mid = Math.abs(px(map, W, 8, 30).r - 128)
		expect(mid).toBeLessThan(edge)
	})

	it('survives degenerate sizes and oversized radii', () => {
		expect(() =>
			buildDisplacementMap({ width: 1, height: 1, radius: 999 }),
		).not.toThrow()
		expect(buildDisplacementMap({ width: 0, height: 0, radius: 0 }).length).toBe(4)
	})
})
