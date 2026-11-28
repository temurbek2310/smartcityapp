import { describe, expect, it } from 'vitest'

import { isChromiumUserAgent, shouldUseRefraction } from './glass-support'

const OK = {
	isChromium: true,
	hasBackdropFilter: true,
	reducedMotion: false,
	reducedTransparency: false,
}

describe('shouldUseRefraction', () => {
	it('enables refraction on capable Chromium', () => {
		expect(shouldUseRefraction(OK)).toBe(true)
	})

	it.each([
		['non-Chromium', { isChromium: false }],
		['no backdrop-filter', { hasBackdropFilter: false }],
		['reduced motion', { reducedMotion: true }],
		['reduced transparency', { reducedTransparency: true }],
	])('falls back on %s', (_name, patch) => {
		expect(shouldUseRefraction({ ...OK, ...patch })).toBe(false)
	})
})

describe('isChromiumUserAgent', () => {
	it('accepts desktop and Android Chrome / Edge', () => {
		expect(
			isChromiumUserAgent(
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
			),
		).toBe(true)
		expect(
			isChromiumUserAgent(
				'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
			),
		).toBe(true)
		expect(
			isChromiumUserAgent(
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
			),
		).toBe(true)
	})

	it('rejects Safari, Firefox and every iOS browser (all WebKit)', () => {
		expect(
			isChromiumUserAgent(
				'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
			),
		).toBe(false)
		expect(
			isChromiumUserAgent(
				'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1',
			),
		).toBe(false)
		expect(
			isChromiumUserAgent(
				'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:132.0) Gecko/20100101 Firefox/132.0',
			),
		).toBe(false)
	})
})
