import { redirect } from 'next/navigation'

// Routing lives on the map now. «Yo‘nalish» links still emit /transport?…
// (lib/navigation.ts routeHref), so the whole query is forwarded verbatim:
// ?parkingId=, ?target=, ?from= are read by the map exactly as this screen
// read them.
export default async function TransportRedirect({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(await searchParams)) {
		for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
			params.append(key, item)
		}
	}
	const query = params.toString()
	redirect(query ? `/map?${query}` : '/map')
}
