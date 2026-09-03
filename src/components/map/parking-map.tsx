'use client'

import type { Coordinate } from '@/lib/geo'
import { UZBEKISTAN_BOUNDS } from '@/lib/geo'
import type { Parking } from '@/lib/types'
import { useEffect, useRef } from 'react'

export function ParkingMap({
	parkings,
	onSelect,
	userLocation,
	routeTo,
	className = 'h-[58vh]',
}: {
	parkings: Parking[]
	onSelect?: (parkingId: string) => void
	userLocation?: Coordinate
	routeTo?: Coordinate
	className?: string
}) {
	const containerRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		if (!containerRef.current) return
		let disposed = false
		let mapInstance: import('maplibre-gl').Map | undefined

		void (async () => {
			const maplibregl = await import('maplibre-gl')
			if (disposed || !containerRef.current) return

			const center: [number, number] =
				routeTo && userLocation
					? [
							(routeTo.lng + userLocation.lng) / 2,
							(routeTo.lat + userLocation.lat) / 2,
						]
					: parkings.length === 1
						? [parkings[0].lng, parkings[0].lat]
						: [69.2797, 41.3111]

			const map = new maplibregl.Map({
				container: containerRef.current,
				style: {
					version: 8,
					sources: {
						osm: {
							type: 'raster',
							tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
							tileSize: 256,
							attribution: '© OpenStreetMap contributors',
						},
					},
					layers: [
						{
							id: 'osm',
							type: 'raster',
							source: 'osm',
						},
					],
				},
				center,
				zoom: routeTo && userLocation ? 10 : parkings.length === 1 ? 13 : 10.5,
				maxBounds: [
					[UZBEKISTAN_BOUNDS.west, UZBEKISTAN_BOUNDS.south],
					[UZBEKISTAN_BOUNDS.east, UZBEKISTAN_BOUNDS.north],
				],
			})
			mapInstance = map
			map.addControl(
				new maplibregl.NavigationControl({ showCompass: false }),
				'top-right',
			)

			for (const parking of parkings) {
				const el = document.createElement('button')
				el.type = 'button'
				el.title = parking.name
				const markerBackground =
					parking.availableSpaces > 0 ? '#0f172a' : '#ef4444'

				el.style.cssText = `
  width: 42px;
  height: 42px;
  border-radius: 16px;
  border: 3px solid white;
  background: ${markerBackground};
  color: white;
  font: 700 11px Arial;
  box-shadow: 0 8px 20px #0f172a35;
  cursor: pointer;
`
				el.textContent = String(parking.availableSpaces)
				el.addEventListener('click', () => onSelect?.(parking.id))
				new maplibregl.Marker({ element: el })
					.setLngLat([parking.lng, parking.lat])
					.addTo(map)
			}

			if (userLocation) {
				const user = document.createElement('div')
				user.style.cssText =
					'width:18px;height:18px;border-radius:50%;border:4px solid white;background:#0ea5e9;box-shadow:0 0 0 6px #0ea5e930;'
				new maplibregl.Marker({ element: user })
					.setLngLat([userLocation.lng, userLocation.lat])
					.addTo(map)
			}

			if (routeTo && userLocation) {
				map.on('load', () => {
					if (disposed) return
					map.addSource('route', {
						type: 'geojson',
						data: {
							type: 'Feature',
							properties: {},
							geometry: {
								type: 'LineString',
								coordinates: [
									[userLocation.lng, userLocation.lat],
									[routeTo.lng, routeTo.lat],
								],
							},
						},
					})
					map.addLayer({
						id: 'route',
						type: 'line',
						source: 'route',
						paint: {
							'line-color': '#0f172a',
							'line-width': 5,
							'line-opacity': 0.8,
						},
					})
					const bounds = new maplibregl.LngLatBounds()
					bounds.extend([userLocation.lng, userLocation.lat])
					bounds.extend([routeTo.lng, routeTo.lat])
					map.fitBounds(bounds, { padding: 60, maxZoom: 14 })
				})
			}
		})()

		return () => {
			disposed = true
			mapInstance?.remove()
		}
	}, [parkings, onSelect, userLocation, routeTo])

	return (
		<div
			ref={containerRef}
			className={`overflow-hidden rounded-[2rem] bg-slate-100 ${className}`}
		/>
	)
}
