// The floating dock belongs to the three browsing screens. Focused flows —
// a lot's page, a booking, a running session, a receipt, and sign-in — own
// the whole screen and their own back affordance, so the dock steps aside.
const FOCUSED_PREFIXES = ['/parking/', '/reservation/', '/session/', '/receipt/']

export function isNavHidden(pathname: string | null | undefined) {
	if (!pathname) return false
	const path = pathname.split(/[?#]/)[0]
	if (path === '/welcome' || path.startsWith('/welcome/')) return true
	return FOCUSED_PREFIXES.some(
		prefix => path.startsWith(prefix) && path.length > prefix.length,
	)
}

export type NavTabId = 'map' | 'bookings' | 'profile'

const TAB_PATHS: Record<NavTabId, string[]> = {
	map: ['/map', '/home', '/transport'],
	bookings: ['/parking', '/reservation', '/session', '/receipt'],
	profile: ['/profile'],
}

export function activeNavTab(pathname: string | null | undefined): NavTabId | null {
	if (!pathname) return null
	const path = pathname.split(/[?#]/)[0]
	for (const tab of Object.keys(TAB_PATHS) as NavTabId[]) {
		if (TAB_PATHS[tab].some(base => path === base || path.startsWith(`${base}/`))) {
			return tab
		}
	}
	return null
}
