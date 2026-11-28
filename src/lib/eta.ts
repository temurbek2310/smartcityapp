// SmartCity has no live traffic backend of its own. Every number here is a
// formula derived from a REAL straight-line distance (see lib/geo.ts), not a
// fabricated constant — but it is still an approximation, not a routing
// engine, and callers should present it as such.
//
// 'walk' is not a routed mode: it only estimates the stroll from a car park
// to the destination (lib/destination-parking). Walking, scooter and metro
// routing are archived — see docs/FUTURE_FEATURES.md.
export type EstimateMode = 'car' | 'walk'

// Rough effective urban speed (km/h), already factoring in an average number
// of stops and lights.
const MODE_SPEED_KMH: Record<EstimateMode, number> = {
	car: 32,
	walk: 4.8,
}

export function estimateMinutesForMode(distanceKm: number, mode: EstimateMode) {
	const speed = MODE_SPEED_KMH[mode]
	return Math.max(3, Math.round((distanceKm / speed) * 60))
}

// Approximate fuel cost for driving, using a typical city consumption and
// fuel price. Not a real receipt — presented next to a "≈" sign in the UI.
const FUEL_L_PER_100KM = 8
const FUEL_PRICE_UZS = 13_500

export function estimateFuelCostUZS(distanceKm: number) {
	const liters = (distanceKm / 100) * FUEL_L_PER_100KM
	return Math.round((liters * FUEL_PRICE_UZS) / 500) * 500
}
