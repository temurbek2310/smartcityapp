import { LocateFixed, Navigation, ShoppingBag, Smile, type LucideIcon } from 'lucide-react'

export type DemoDestination = {
	id: string
	icon: LucideIcon
	title: string
	// Street address exactly as the address book spells it. Left out for the
	// driver's own position, whose subtitle is the live location status the
	// page already computes.
	address?: string
	// Which real parking from src/data/parkings.ts a route to this place
	// targets. SmartCity has no place database or geocoder, so the link is
	// declared here instead of derived from coordinates. Without one the
	// page keeps its existing behaviour and routes to the closest parking.
	parkingId?: string
	point?: { lat: number; lng: number }
}

// Public destinations for the /transport picker. Place names and street
// addresses are kept verbatim — SmartCity has no address catalog of its own
// and translating them would invent data. None of this is mixed into
// PARKINGS: each entry only points at a real parking that already exists
// there, so picking one moves real route state rather than text.
//
// Every row is a public landmark or the driver's own live position; this
// customer has saved no places of their own.
//
// (Formerly the DEMO_DESTINATIONS export of data/demo-transport.ts. The rest
// of that file — facts, timeline, tips, buses, metro lines — is archived; see
// docs/FUTURE_FEATURES.md.)
export const DEMO_DESTINATIONS: DemoDestination[] = [
	{
		id: 'me',
		icon: LocateFixed,
		title: 'Mening joylashuvim',
	},
	{
		id: 'magic-city',
		icon: ShoppingBag,
		title: 'Magic City',
		address: 'ул. Амира Темура, 88',
		parkingId: 'magic-city',
	},
	{
		id: 'humo-arena',
		icon: Smile,
		title: 'Humo Arena',
		address: 'ул. Бабура, 40',
		parkingId: 'humo-arena',
	},
	{
		id: 'airport',
		icon: Navigation,
		title: 'Toshkent aeroporti',
		address: 'Toshkent xalqaro aeroporti',
		point: { lat: 41.2570, lng: 69.2810 },
	},
]
