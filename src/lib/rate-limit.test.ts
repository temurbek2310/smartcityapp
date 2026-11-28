import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
	checkDirectionsRateLimit,
	extractClientIp,
	resetRateLimitForTests,
} from '@/lib/rate-limit'

describe('extractClientIp', () => {
	it('reads the first valid IP from x-forwarded-for', () => {
		const headers = new Headers({
			'x-forwarded-for': '203.0.113.195, 70.41.3.18, 150.172.238.178',
			'x-real-ip': '198.51.100.1',
		})
		expect(extractClientIp(headers)).toBe('203.0.113.195')
	})

	it('skips invalid entries in x-forwarded-for and falls back to x-real-ip', () => {
		const headers = new Headers({
			'x-forwarded-for': 'not-an-ip, 999.999.999.999',
			'x-real-ip': '2001:db8::1',
		})
		expect(extractClientIp(headers)).toBe('2001:db8::1')
	})

	it('returns unknown when no valid IP header is present', () => {
		expect(extractClientIp(new Headers())).toBe('unknown')
	})
})

describe('checkDirectionsRateLimit (in-memory)', () => {
	beforeEach(() => {
		resetRateLimitForTests()
		vi.stubEnv('UPSTASH_REDIS_REST_URL', '')
		vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '')
	})

	afterEach(() => {
		vi.unstubAllEnvs()
		vi.unstubAllGlobals()
	})

	it('enforces the burst cap (5 req / 10s) and recovers after the window', async () => {
		const start = 1_000_000
		for (let i = 0; i < 5; i++) {
			const res = await checkDirectionsRateLimit('198.51.100.10', start + i * 100)
			expect(res.allowed).toBe(true)
		}

		const blocked = await checkDirectionsRateLimit('198.51.100.10', start + 600)
		expect(blocked.allowed).toBe(false)
		expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1)
		expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(10)

		// Different IP is unaffected.
		const otherIp = await checkDirectionsRateLimit('198.51.100.11', start + 600)
		expect(otherIp.allowed).toBe(true)

		// After 10s burst window passes, requests are allowed again.
		const recovered = await checkDirectionsRateLimit('198.51.100.10', start + 10_001)
		expect(recovered.allowed).toBe(true)
	})

	it('enforces the sustained cap (20 req / 60s)', async () => {
		const start = 2_000_000
		// Space 20 requests 2.5s apart (50s total) so burst (5/10s) is never triggered.
		for (let i = 0; i < 20; i++) {
			const res = await checkDirectionsRateLimit('198.51.100.20', start + i * 2500)
			expect(res.allowed).toBe(true)
		}

		const blocked = await checkDirectionsRateLimit('198.51.100.20', start + 50_100)
		expect(blocked.allowed).toBe(false)
		expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1)
	})

	it('bounds tracked keys to prevent unbounded memory growth', async () => {
		const start = 3_000_000
		for (let i = 0; i < 2100; i++) {
			const res = await checkDirectionsRateLimit(`10.0.${Math.floor(i / 256)}.${i % 256}`, start)
			expect(res.allowed).toBe(true)
		}
	})
})

describe('checkDirectionsRateLimit (Upstash REST)', () => {
	beforeEach(() => {
		resetRateLimitForTests()
		vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://example.upstash.io')
		vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token')
	})

	afterEach(() => {
		vi.unstubAllEnvs()
		vi.unstubAllGlobals()
	})

	it('uses Upstash REST pipeline when configured and returns 429 metadata when exceeded', async () => {
		const fetchMock = vi.fn<typeof fetch>()
		fetchMock
			.mockResolvedValueOnce(
				new Response(JSON.stringify([{ result: 'OK' }, { result: 6 }, { result: 7500 }]), { status: 200 }),
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify([{ result: 'OK' }, { result: 6 }, { result: 55000 }]), { status: 200 }),
			)
		vi.stubGlobal('fetch', fetchMock)

		const res = await checkDirectionsRateLimit('203.0.113.5', 1_000_000)
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(res.allowed).toBe(false)
		expect(res.retryAfterSeconds).toBe(8)
	})

	it('falls back to in-memory limiter if Upstash fails', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new Error('network down'))
		vi.stubGlobal('fetch', fetchMock)

		const res = await checkDirectionsRateLimit('203.0.113.6', 1_000_000)
		expect(res.allowed).toBe(true)
	})
})
