import { redirect } from 'next/navigation'

// Home is the map now. Old links and bookmarks keep working: the query
// travels along, and the legacy `?place=<id>` becomes the map's `?target=`.
export default async function HomeRedirect({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(await searchParams)) {
		for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
			if (key === 'place') params.append('target', `place:${item}`)
			else params.append(key, item)
		}
	}
	const query = params.toString()
	redirect(query ? `/map?${query}` : '/map')
}
