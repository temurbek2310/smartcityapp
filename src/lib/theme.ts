'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_STORAGE_KEY = 'smartcity-theme'

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
	if (raw === 'light' || raw === 'dark' || raw === 'system') return raw
	return 'system'
}

export function resolveDarkMode(pref: ThemePreference, systemPrefersDark: boolean): boolean {
	if (pref === 'dark') return true
	if (pref === 'light') return false
	return systemPrefersDark
}

// Tiny inline script run in <head> before first paint to prevent white-flash FOUC
// when Dark Mode (or system dark) is active.
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}');var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=p==='dark'||(p!=='light'&&m);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`

const THEME_EVENT = 'smartcity-theme-change'

function readStoredPreference(): ThemePreference {
	if (typeof window === 'undefined') return 'system'
	try {
		return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY))
	} catch {
		return 'system'
	}
}

function readSystemDark(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
	return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function subscribeTheme(onChange: () => void): () => void {
	if (typeof window === 'undefined') return () => {}
	const media =
		typeof window.matchMedia === 'function'
			? window.matchMedia('(prefers-color-scheme: dark)')
			: null
	const onStorage = (event: StorageEvent) => {
		if (event.key === null || event.key === THEME_STORAGE_KEY) onChange()
	}
	window.addEventListener(THEME_EVENT, onChange)
	window.addEventListener('storage', onStorage)
	media?.addEventListener('change', onChange)
	return () => {
		window.removeEventListener(THEME_EVENT, onChange)
		window.removeEventListener('storage', onStorage)
		media?.removeEventListener('change', onChange)
	}
}

export function applyThemeToDocument(pref: ThemePreference): boolean {
	const isDark = resolveDarkMode(pref, readSystemDark())
	if (typeof document !== 'undefined') {
		const root = document.documentElement
		root.classList.toggle('dark', isDark)
		root.style.colorScheme = isDark ? 'dark' : 'light'
	}
	return isDark
}

export function useTheme() {
	const preference = useSyncExternalStore<ThemePreference>(
		subscribeTheme,
		readStoredPreference,
		() => 'system',
	)
	const systemDark = useSyncExternalStore<boolean>(
		subscribeTheme,
		readSystemDark,
		() => false,
	)

	const isDark = resolveDarkMode(preference, systemDark)

	useEffect(() => {
		applyThemeToDocument(preference)
	}, [preference, systemDark])

	const setPreference = useCallback((next: ThemePreference) => {
		try {
			window.localStorage.setItem(THEME_STORAGE_KEY, next)
		} catch {
			// Private browsing or storage quota errors still update the live document.
		}
		applyThemeToDocument(next)
		window.dispatchEvent(new Event(THEME_EVENT))
	}, [])

	return { preference, isDark, setPreference }
}
