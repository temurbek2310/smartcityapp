import { describe, expect, it } from 'vitest'

import {
	parseThemePreference,
	resolveDarkMode,
	THEME_INIT_SCRIPT,
	THEME_STORAGE_KEY,
} from '@/lib/theme'

describe('theme helpers', () => {
	it('parses valid preferences and defaults invalid values to system', () => {
		expect(parseThemePreference('light')).toBe('light')
		expect(parseThemePreference('dark')).toBe('dark')
		expect(parseThemePreference('system')).toBe('system')
		expect(parseThemePreference(null)).toBe('system')
		expect(parseThemePreference('sepia')).toBe('system')
	})

	it('resolves dark mode based on preference and OS setting', () => {
		expect(resolveDarkMode('dark', false)).toBe(true)
		expect(resolveDarkMode('light', true)).toBe(false)
		expect(resolveDarkMode('system', true)).toBe(true)
		expect(resolveDarkMode('system', false)).toBe(false)
	})

	it('includes the storage key and try/catch guard in the pre-paint script', () => {
		expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY)
		expect(THEME_INIT_SCRIPT).toContain('try{')
		expect(THEME_INIT_SCRIPT).toContain('colorScheme')
	})
})
