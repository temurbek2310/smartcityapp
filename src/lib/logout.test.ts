import { describe, expect, it } from 'vitest'

import { deleteAccount, logOut, resetDemoData } from './account-exit'
import { clearAccountStorage, clearUserOwnedStorage, MAIN_STATE_KEY, migrateLegacyKeys } from './account-storage'
import { liveBookingCount } from './booking-lifecycle'
import { initialState, loggedOutState, USER_ACTIVITY_KEYS } from './initial-state'
import type { Reservation, ReservationStatus, SmartCityState } from './types'

const reservation = (status: ReservationStatus, id = `r-${status}`): Reservation => ({
	id,
	parkingId: 'amir-temur',
	userPhone: '+998901111111',
	startAt: '2026-09-20T06:30:00.000Z',
	endAt: '2026-09-20T08:30:00.000Z',
	durationHours: 2,
	pricePerHour: 12000,
	estimatedTotal: 24000,
	status,
	createdAt: '2026-09-20T05:00:00.000Z',
})

const bookings = (patch: Partial<Pick<SmartCityState, 'reservations'>>) => ({
	reservations: [],
	...patch,
})

// User A, signed in, with a full history and nothing live.
function userAState(): SmartCityState {
	return {
		...initialState,
		hydrated: true,
		onboardingDone: true,
		user: { name: 'User A', phone: '+998901111111', vehiclePlate: '01 A 123 BC' },
		reservations: [reservation('completed'), reservation('cancelled')],
	}
}

describe('loggedOutState', () => {
	it('clears the profile and every store of activity', () => {
		const next = loggedOutState(userAState())
		expect(next.user).toBeNull()
		for (const key of USER_ACTIVITY_KEYS) expect(next[key]).toEqual([])
	})

	it('keeps the device facts: onboarding and hydration', () => {
		const next = loggedOutState(userAState())
		expect(next.onboardingDone).toBe(true)
		expect(next.hydrated).toBe(true)
		expect(loggedOutState({ ...userAState(), onboardingDone: false }).onboardingDone).toBe(false)
	})

	// Anything not deliberately kept is the fresh-install value, so a store
	// added later is cleared without anyone remembering to list it here.
	it('differs from a fresh install only in the device facts', () => {
		expect(loggedOutState(userAState())).toEqual({ ...initialState, hydrated: true, onboardingDone: true })
	})

	it('does not mutate the state it was given', () => {
		const before = userAState()
		const snapshot = structuredClone(before)
		loggedOutState(before)
		expect(before).toEqual(snapshot)
	})
})

describe('liveBookingCount — what blocks logout', () => {
	it.each(['reserved', 'active'] as const)('parking %s is live', status => {
		expect(liveBookingCount(bookings({ reservations: [reservation(status)] }))).toBe(1)
	})

	it.each([
		['parking completed', bookings({ reservations: [reservation('completed')] })],
		['parking cancelled', bookings({ reservations: [reservation('cancelled')] })],
	])('%s is history and does not block', (_, state) => {
		expect(liveBookingCount(state)).toBe(0)
	})

	it('one live record among history blocks', () => {
		expect(liveBookingCount(bookings({
			reservations: [reservation('completed'), reservation('active')],
		}))).toBe(1)
	})

	it('counts every live reservation', () => {
		expect(liveBookingCount(bookings({
			reservations: [reservation('active'), reservation('reserved', 'r2'), reservation('completed')],
		}))).toBe(2)
	})

	it('a whole history with nothing live allows logout', () => {
		expect(liveBookingCount(userAState())).toBe(0)
	})

	it('an empty account allows logout', () => {
		expect(liveBookingCount(initialState)).toBe(0)
	})
})

function memoryStorage(entries: [string, string][]) {
	const data = new Map(entries)
	const storage: Storage = {
		get length() { return data.size },
		key: index => [...data.keys()][index] ?? null,
		getItem: key => data.get(key) ?? null,
		setItem: (key, value) => { data.set(key, value) },
		removeItem: key => { data.delete(key) },
		clear: () => data.clear(),
	}
	return { data, storage }
}

const DEVICE_ENTRIES: [string, string][] = [
	['smartcity-parking-filters', '{"sort":"price"}'],
	['citygoo-map-layers', '{"traffic":false}'],
	['unrelated-device-key', 'x'],
]

const USER_ENTRIES: [string, string][] = [
	['citygoo-place-favorites', '["coffee-lab"]'],
	['smartcity-parking-meta-r1', '{"bay":"A-01"}'],
	// A finished booking's metadata that no reservation in state names any more.
	['smartcity-parking-meta-long-gone', '{"bay":"B-07"}'],
	['citygoo-parking-meta-unmigrated', '{"bay":"C-02"}'],
]

describe('logout storage cleanup', () => {
	it('removes the legacy place favorites and every parking metadata key', () => {
		const { data, storage } = memoryStorage([...USER_ENTRIES, ...DEVICE_ENTRIES, ['another-app', 'keep']])
		clearUserOwnedStorage(storage)
		for (const [key] of USER_ENTRIES) expect(data.has(key)).toBe(false)
	})

	it('keeps parking filters, map layers and other apps', () => {
		const { data, storage } = memoryStorage([...USER_ENTRIES, ...DEVICE_ENTRIES, ['another-app', 'keep']])
		clearUserOwnedStorage(storage)
		expect([...data.entries()]).toEqual([...DEVICE_ENTRIES, ['another-app', 'keep']])
	})

	// The store rewrites the main blob with the signed-out state; removing it
	// here would lose onboardingDone if the tab closed before that write.
	it('leaves the main blob for the store to rewrite', () => {
		const { data, storage } = memoryStorage([[MAIN_STATE_KEY, '{}'], ...USER_ENTRIES])
		clearUserOwnedStorage(storage)
		expect([...data.keys()]).toEqual([MAIN_STATE_KEY])
	})
})

describe('reset still means a fresh install', () => {
	it('clears the main blob, the legacy blob, user-owned keys, parking filters and map layers', () => {
		const { data, storage } = memoryStorage([
			[MAIN_STATE_KEY, '{}'], ['smartcity-mvp-v1', '{}'], ...USER_ENTRIES, ...DEVICE_ENTRIES, ['another-app', 'keep'],
		])
		clearAccountStorage(storage)
		expect([...data.entries()]).toEqual([
			['unrelated-device-key', 'x'], ['another-app', 'keep'],
		])
	})
})

// No real accounts exist, so the boundary is proven on the state itself:
// whatever A leaves behind is what B signs in to.
describe('User A signs out, User B signs in', () => {
	it('B inherits none of A’s activity', () => {
		const a = userAState()
		expect(liveBookingCount(a)).toBe(0)
		const afterLogout = loggedOutState(a)
		// login() in the store: spreads the current state, sets the profile and
		// prepends its welcome.
		const b: SmartCityState = {
			...afterLogout,
			onboardingDone: true,
			user: { name: 'User B', phone: '+998902222222' },
		}
		expect(b.reservations).toEqual([])
		expect(JSON.stringify(b)).not.toContain('User A')
		expect(JSON.stringify(b)).not.toContain('+998901111111')
	})

	it('B finds none of A’s side storage, and A’s device preferences remain', () => {
		const { data, storage } = memoryStorage([...USER_ENTRIES, ...DEVICE_ENTRIES])
		clearUserOwnedStorage(storage)
		expect([...data.keys()].filter(key => key.startsWith('smartcity-parking-meta-'))).toEqual([])
		expect(data.has('citygoo-place-favorites')).toBe(false)
		expect(data.get('smartcity-parking-filters')).toBe('{"sort":"price"}')
		expect(data.get('citygoo-map-layers')).toBe('{"traffic":false}')
	})
})

// The same guard, applied the way the store applies it.
const LIVE_CASES: [string, Partial<SmartCityState>][] = [
	['parking reserved', { reservations: [reservation('reserved')] }],
	['parking active', { reservations: [reservation('active')] }],
]

describe.each([
	['logout', logOut],
	['account deletion', deleteAccount],
	['demo reset', resetDemoData],
])('%s with a live booking', (_, exit) => {
	it.each(LIVE_CASES)('is blocked by %s', (__, live) => {
		const state = { ...userAState(), ...live }
		expect(exit(state)).toEqual({ ok: false, live: 1 })
	})

	it('is blocked when the live one sits among history', () => {
		const a = userAState()
		const state = { ...a, reservations: [...a.reservations, reservation('reserved', 'r-live')] }
		expect(exit(state)).toEqual({ ok: false, live: 1 })
	})

	it('is allowed with history only', () => {
		expect(exit(userAState()).ok).toBe(true)
	})
})

describe('account deletion when allowed', () => {
	// Unchanged from before the guard: the state resetDemo() sets.
	it('is a fresh install, onboarding included', () => {
		const exit = deleteAccount(userAState())
		expect(exit).toEqual({ ok: true, state: { ...initialState, hydrated: true } })
	})

	it('differs from logout only in forgetting onboarding', () => {
		const out = logOut(userAState())
		const deleted = deleteAccount(userAState())
		if (!out.ok || !deleted.ok) throw new Error('expected both to be allowed')
		expect(out.state).toEqual({ ...deleted.state, onboardingDone: true })
	})
})

describe('demo reset when allowed', () => {
	// The decision only gates resetDemo(); what it produces is unchanged.
	it('is the same fresh install as account deletion', () => {
		expect(resetDemoData(userAState())).toEqual(deleteAccount(userAState()))
		expect(resetDemoData(userAState())).toEqual({ ok: true, state: { ...initialState, hydrated: true } })
	})
})

describe('citygoo-* -> smartcity-* key migration', () => {
	it('moves filters and booking meta, keeps new-name values, and is idempotent', () => {
		const { data, storage } = memoryStorage([
			['citygoo-parking-filters', '{"sort":"price"}'],
			['citygoo-parking-meta-r1', '{"bay":"A-01"}'],
			['citygoo-parking-meta-r2', '{"bay":"old"}'],
			['smartcity-parking-meta-r2', '{"bay":"new"}'],
			['another-app', 'keep'],
		])
		migrateLegacyKeys(storage)
		migrateLegacyKeys(storage)
		expect(Object.fromEntries(data)).toEqual({
			'smartcity-parking-filters': '{"sort":"price"}',
			'smartcity-parking-meta-r1': '{"bay":"A-01"}',
			'smartcity-parking-meta-r2': '{"bay":"new"}',
			'another-app': 'keep',
		})
	})
})
