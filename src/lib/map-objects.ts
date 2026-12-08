import { CircleParking, MapPin, type LucideIcon } from 'lucide-react'

import { PLACES } from '@/data/places'
import { distanceKm, type Coordinate } from '@/lib/geo'
import { formatNumber, formatUZS } from '@/lib/format'
import type { Parking, PlaceCategory } from '@/lib/types'
import { searchMatches } from '@/lib/search'

// One list of everything the city map can plot. Each screen already owns its
// own catalog and its own sort; the map is the one surface that has to show
// them side by side, so the union lives here rather than inside the screen.

// V1 plots parkings. Places are the destination catalog the route picker
// searches; they are not drawn on the map. (Queue, event, transit, traffic and
// bike objects are archived — see docs/FUTURE_FEATURES.md.)
export type MapCatalogKind = 'place' | 'parking'
export type MapObjectKind = MapCatalogKind
export type MapSymbol = MapObjectKind | 'food' | 'shops' | 'health' | 'fun'

export type MapObject = {
	kind: MapObjectKind
	id: string
	title: string
	subtitle: string
	address: string
	// The one line under the title in the list and on the card.
	meta: string
	// The short pill on the pin, when the object has a number worth reading
	// from the map itself.
	tag: string | null
	// The compact hourly price a pill pin prints (parkings only).
	pill?: string | null
	availableSpaces?: number
	lat: number
	lng: number
	distanceKm: number
	icon: LucideIcon
	// Hex, not a class: it is written straight onto a DOM marker the map
	// engine owns, which never sees Tailwind's stylesheet.
	color: string
	symbol?: MapSymbol
	// Where "Ochish" goes.
	href: string
	// The parking every object routes through — the app's rule that a demo
	// place's actions always land on a real lot.
	parkingId: string | null
}

const BRAND = '#6c47e0'
const OK = '#12b76a'
const WARN = '#f79009'
const BAD = '#f04438'

// the reference design's freeColorHex(): ≥30% free reads comfortable, ≥15% tight.
function freeColor(percent: number) {
	if (percent >= 30) return OK
	if (percent >= 15) return WARN
	return BAD
}

function placeObjects(origin: Coordinate | undefined): MapObject[] {
	return PLACES.map(place => ({
		kind: 'place' as const,
		id: place.id,
		title: place.title,
		subtitle: place.subtitle,
		address: place.address,
		meta: `★ ${place.rating} · ${place.reviews} sharh · ${place.subtitle}`,
		tag: place.free != null ? `${place.free} joy` : null,
		lat: place.lat,
		lng: place.lng,
		distanceKm: origin
			? distanceKm(origin, { lat: place.lat, lng: place.lng })
			: place.distanceKm,
		icon: MapPin,
		color: BRAND,
		symbol: (['food', 'shops', 'health', 'fun'] as string[]).includes(place.category)
			? place.category as MapSymbol : 'place',
		href: `/map?target=${mapObjectKey({ kind: 'place', id: place.id })}`,
		parkingId: place.parkingId ?? null,
	}))
}

function parkingObjects(
	parkings: Parking[],
	origin: Coordinate | undefined,
): MapObject[] {
	return parkings.map(parking => {
		const percent = parking.totalSpaces
			? Math.round((parking.availableSpaces / parking.totalSpaces) * 100)
			: 0

		return {
			kind: 'parking' as const,
			id: parking.id,
			title: parking.name,
			subtitle: 'Parking',
			address: parking.address,
			meta: `${parking.totalSpaces} dan ${parking.availableSpaces} bo‘sh · ${formatUZS(parking.pricePerHour)}/soat`,
			tag: parking.availableSpaces > 0 ? `${parking.availableSpaces} joy` : 'TO‘LA',
			pill: `${formatNumber(Math.round(parking.pricePerHour / 1000))}k`,
			availableSpaces: parking.availableSpaces,
			lat: parking.lat,
			lng: parking.lng,
			distanceKm: origin ? distanceKm(origin, parking) : 0,
			icon: CircleParking,
			color: freeColor(percent),
			href: `/parking/${parking.id}`,
			parkingId: parking.id,
		}
	})
}

export function inMapCategory(
	object: Pick<MapObject, 'kind' | 'id'>,
	category: MapCatalogKind | 'all',
) {
	if (category === 'all') return true
	return object.kind === category
}

export function buildMapObjects({
	parkings,
	category = 'all',
	query = '',
	origin,
	city,
	placeCategory = 'all',
}: {
	parkings: Parking[]
	category?: MapCatalogKind | 'all'
	query?: string
	origin?: Coordinate
	city?: string
	placeCategory?: PlaceCategory
}): MapObject[] {
	const all = [
		...(category === 'all' || category === 'place'
			? placeObjects(origin).filter(object =>
				inMapCategory(object, category) &&
				(!city || city === 'Toshkent') && (placeCategory === 'all' ||
					PLACES.find(place => place.id === object.id)?.category === placeCategory))
			: []),
		...(category === 'all' || category === 'parking'
			? parkingObjects(parkings.filter(parking => !city || parking.city === city), origin)
			: []),
	]

	const needle = query.trim().toLowerCase()
	const matched = needle
		? all.filter(object =>
				searchMatches(`${object.title} ${object.address} ${object.subtitle}`, needle),
			)
		: all

	return matched.sort((a, b) => a.distanceKm - b.distanceKm)
}

export function mapObjectKey(object: Pick<MapObject, 'kind' | 'id'>) {
	return `${object.kind}:${object.id}`
}
