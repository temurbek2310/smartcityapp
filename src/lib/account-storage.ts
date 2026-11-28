// Who owns each localStorage key this app writes, written down once.
//
// User-owned: something this customer did. Logout removes it, because there is
// no account id to file it under and the next person to sign in on this device
// would otherwise inherit it.
//
// Device preferences: how this device is set up to look. Logout keeps them;
// only a full demo reset (a fresh install) removes them.
//
// Not listed on purpose: `smartcity-install-dismissed` lives in sessionStorage
// and belongs to the browser session, not to anyone's account.

// AppProvider's own blob. Logout does not remove it — the store rewrites it
// with the signed-out state, which is how onboardingDone survives.
export const MAIN_STATE_KEY = 'smartcity-v1'

// Keys written by earlier builds. Never read; removed on reset/delete so a
// deleted account leaves no trace. citygoo-place-favorites (archived Favorites
// feature) and citygoo-map-layers (archived layer switches) have no writer in V1.
const LEGACY_KEYS = new Set([
	'smartcity-mvp-v1',
	'citygoo-place-favorites',
	'citygoo-map-layers',
])

// Pre-rename (citygoo-*) names of the two side stores V1 still writes. They are
// moved to the smartcity-* names once by migrateLegacyKeys.
const LEGACY_FILTERS_KEY = 'citygoo-parking-filters'
const LEGACY_META_PREFIX = 'citygoo-parking-meta-'

export const PARKING_FILTERS_KEY = 'smartcity-parking-filters'
// One key per parking reservation (booking-meta.ts). Removed by prefix, not
// by the current reservation ids: finished bookings leave theirs behind.
export const PARKING_META_PREFIX = 'smartcity-parking-meta-'

// What a fresh install additionally does not have.
const RESET_DEVICE_KEYS = new Set([PARKING_FILTERS_KEY, LEGACY_FILTERS_KEY])

function isUserOwnedSideKey(key: string) {
	return (
		key === 'citygoo-place-favorites' ||
		key.startsWith(PARKING_META_PREFIX) ||
		key.startsWith(LEGACY_META_PREFIX)
	)
}

// Keys are collected first: removing while indexing would skip entries.
// Other applications sharing this origin keep their data.
function removeKeys(storage: Storage, shouldRemove: (key: string) => boolean) {
	const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
	for (const key of keys) {
		if (key && shouldRemove(key)) storage.removeItem(key)
	}
}

// Logout: the side stores that hold this customer's activity. Parking
// filters stay with the device.
export function clearUserOwnedStorage(storage: Storage) {
	removeKeys(storage, isUserOwnedSideKey)
}

// Account deletion and demo reset: back to a fresh install — the main blob,
// every user-owned side store and the device preferences a fresh install
// would not have.
export function clearAccountStorage(storage: Storage) {
	removeKeys(
		storage,
		key =>
			key === MAIN_STATE_KEY ||
			LEGACY_KEYS.has(key) ||
			RESET_DEVICE_KEYS.has(key) ||
			isUserOwnedSideKey(key),
	)
	// Nothing is written back: leaving a key behind would mean a deleted
	// account still had a trace in storage.
}

// One-time, idempotent move of citygoo-* side-store keys to smartcity-*, so
// existing users keep their filters and bay choices. A value already stored
// under the new name wins; the old key is removed either way.
export function migrateLegacyKeys(storage: Storage) {
	const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
	for (const key of keys) {
		if (!key) continue
		let target: string | null = null
		if (key === LEGACY_FILTERS_KEY) target = PARKING_FILTERS_KEY
		else if (key.startsWith(LEGACY_META_PREFIX))
			target = PARKING_META_PREFIX + key.slice(LEGACY_META_PREFIX.length)
		if (!target) continue
		if (storage.getItem(target) === null) {
			const value = storage.getItem(key)
			if (value !== null) storage.setItem(target, value)
		}
		storage.removeItem(key)
	}
}
