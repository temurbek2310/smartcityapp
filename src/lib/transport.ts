import type { LucideIcon } from 'lucide-react'
import { Car } from 'lucide-react'

// V1 routes by car only. Metro, scooter and walking are archived — see
// docs/FUTURE_FEATURES.md. The type stays a union-in-waiting (a single member)
// so every `mode` field in the routing stack keeps its name and V2 can widen
// it without touching call sites.
export type TransportMode = 'car'

// No travel time lives here. A duration belongs to a route, and this entry
// knows nothing about where the customer is going.
export const TRANSPORT_MODES: {
	id: TransportMode
	label: string
	icon: LucideIcon
}[] = [{ id: 'car', label: 'Avto', icon: Car }]

// What a route opens on when nobody has chosen yet.
export const DEFAULT_TRANSPORT_MODE: TransportMode = 'car'

export function isTransportMode(value: string | null): value is TransportMode {
	return value === 'car'
}
