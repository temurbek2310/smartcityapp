// Pure maths for the draggable bottom sheet: which detent a drag should end on.
// Kept out of the component so it can be unit-tested without a DOM.

export type SheetDetent = 'peek' | 'half' | 'full'

export const DETENT_ORDER: readonly SheetDetent[] = ['peek', 'half', 'full']

export type DetentHeights = Record<SheetDetent, number>

// Pixels per millisecond. Above FLICK a drag is a gesture of intent ("throw
// the sheet up"), below it the position it was released at decides.
const FLICK = 0.5
const HARD_FLICK = 1.6
// How far ahead the release position is projected, so a still-moving finger
// lands where it was heading rather than where it happened to be.
const PROJECT_MS = 120

// A drag past the ends is allowed a little give, then held.
export const RUBBER_BAND_PX = 24

export function clampSheetHeight(height: number, heights: DetentHeights) {
	return Math.min(heights.full, Math.max(heights.peek - RUBBER_BAND_PX, height))
}

// `currentPx` is the sheet's visible height at release, `velocityPxPerMs`
// is positive when the sheet is growing (finger moving up).
export function resolveSnap({
	current,
	currentPx,
	velocityPxPerMs,
	heights,
}: {
	current: SheetDetent
	currentPx: number
	velocityPxPerMs: number
	heights: DetentHeights
}): SheetDetent {
	const speed = Math.abs(velocityPxPerMs)

	if (speed >= FLICK) {
		const from = nearest(currentPx, heights)
		const step = velocityPxPerMs > 0 ? 1 : -1
		const index = DETENT_ORDER.indexOf(current === from ? current : from)
		const target = speed >= HARD_FLICK ? (step > 0 ? 2 : 0) : index + step
		return DETENT_ORDER[Math.min(2, Math.max(0, target))]
	}

	return nearest(currentPx + velocityPxPerMs * PROJECT_MS, heights)
}

function nearest(px: number, heights: DetentHeights): SheetDetent {
	let best: SheetDetent = 'peek'
	let bestDistance = Infinity
	for (const detent of DETENT_ORDER) {
		const distance = Math.abs(heights[detent] - px)
		if (distance < bestDistance) {
			best = detent
			bestDistance = distance
		}
	}
	return best
}

// Velocity over the last `windowMs` of pointer samples (y grows downward on
// screen, so a finger moving up gives a positive growth rate).
export type DragSample = { y: number; t: number }

export function sheetVelocity(samples: readonly DragSample[], windowMs = 80) {
	if (samples.length < 2) return 0
	const last = samples[samples.length - 1]
	let first = samples[0]
	for (const sample of samples) {
		if (last.t - sample.t <= windowMs) {
			first = sample
			break
		}
	}
	const dt = last.t - first.t
	if (dt <= 0) return 0
	return (first.y - last.y) / dt
}
