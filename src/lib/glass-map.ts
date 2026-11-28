// Displacement map for the LiquidGlass lens.
//
// Returns RGBA bytes for an SVG <feDisplacementMap>: R encodes x offset, G
// encodes y offset, 128 is "no displacement". Only a thin bezel band along the
// edge of the rounded rectangle is displaced (strongest at the very edge,
// easing to zero toward the interior), so content in the middle stays crisp
// and readable — the subtle, Apple-like refraction rather than a fisheye.
//
// Pure maths so it can be unit-tested without a canvas; the component turns
// the bytes into a PNG data URL on the client.

export interface GlassMapOptions {
	width: number
	height: number
	/** Corner radius in the same units as width/height. */
	radius: number
	/** Bezel (displaced band) thickness; defaults to a radius-derived value. */
	bezel?: number
}

export function buildDisplacementMap({
	width,
	height,
	radius,
	bezel,
}: GlassMapOptions): Uint8ClampedArray<ArrayBuffer> {
	const w = Math.max(1, Math.round(width))
	const h = Math.max(1, Math.round(height))
	const data = new Uint8ClampedArray(new ArrayBuffer(w * h * 4))

	const halfW = w / 2
	const halfH = h / 2
	const r = Math.min(Math.max(radius, 0), Math.min(halfW, halfH))
	const band = Math.min(
		Math.max(bezel ?? Math.max(r * 0.9, 10), 1),
		Math.min(halfW, halfH),
	)

	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			// Pixel centre relative to the shape centre.
			const px = x + 0.5 - halfW
			const py = y + 0.5 - halfH
			const qx = Math.abs(px) - (halfW - r)
			const qy = Math.abs(py) - (halfH - r)
			const ox = Math.max(qx, 0)
			const oy = Math.max(qy, 0)
			const outer = Math.hypot(ox, oy)
			// Signed distance: negative inside the rounded rect.
			const d = outer + Math.min(Math.max(qx, qy), 0) - r
			const inside = -d

			let dx = 0
			let dy = 0
			if (inside >= 0 && inside < band) {
				// Gradient of d = outward normal.
				let gx: number
				let gy: number
				if (outer > 0) {
					gx = (Math.sign(px) * ox) / outer
					gy = (Math.sign(py) * oy) / outer
				} else if (qx > qy) {
					gx = Math.sign(px)
					gy = 0
				} else {
					gx = 0
					gy = Math.sign(py)
				}
				const t = 1 - inside / band
				const mag = t * t // convex bezel profile
				dx = gx * mag
				dy = gy * mag
			}

			const i = (y * w + x) * 4
			data[i] = 128 + dx * 127
			data[i + 1] = 128 + dy * 127
			data[i + 2] = 128
			data[i + 3] = 255
		}
	}
	return data
}
