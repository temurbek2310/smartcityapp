// Rate limiter for POST /api/directions.
// Uses Upstash Redis REST when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
// are configured, and falls back to a bounded in-memory sliding-window limiter.

export type RateLimitWindow = {
	max: number
	windowMs: number
}

export type RateLimitResult = {
	allowed: boolean
	retryAfterSeconds: number
	remaining: number
}

const MAX_TRACKED_KEYS = 2000

const DEFAULT_BURST_MAX = 5
const DEFAULT_BURST_WINDOW_MS = 10_000
const DEFAULT_SUSTAINED_MAX = 20
const DEFAULT_SUSTAINED_WINDOW_MS = 60_000

function readPositiveIntEnv(name: string, fallback: number): number {
	const raw = process.env[name]
	if (!raw) return fallback
	const parsed = Number.parseInt(raw, 10)
	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function getDirectionsRateLimits(): { burst: RateLimitWindow; sustained: RateLimitWindow } {
	return {
		burst: {
			max: readPositiveIntEnv('DIRECTIONS_BURST_MAX', DEFAULT_BURST_MAX),
			windowMs: readPositiveIntEnv('DIRECTIONS_BURST_WINDOW_MS', DEFAULT_BURST_WINDOW_MS),
		},
		sustained: {
			max: readPositiveIntEnv('DIRECTIONS_RATE_LIMIT_MAX', DEFAULT_SUSTAINED_MAX),
			windowMs: readPositiveIntEnv('DIRECTIONS_RATE_LIMIT_WINDOW_MS', DEFAULT_SUSTAINED_WINDOW_MS),
		},
	}
}

const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/
const IPV6_RE = /^[0-9a-fA-F:]+$/

function isValidIp(candidate: string): boolean {
	if (!candidate || candidate.length > 45) return false
	if (IPV4_RE.test(candidate)) {
		return candidate.split('.').every(octet => {
			const n = Number(octet)
			return n >= 0 && n <= 255
		})
	}
	return candidate.includes(':') && IPV6_RE.test(candidate)
}

export function extractClientIp(headers: Headers): string {
	const forwarded = headers.get('x-forwarded-for')
	if (forwarded) {
		for (const part of forwarded.split(',')) {
			const candidate = part.trim()
			if (isValidIp(candidate)) return candidate
		}
	}

	const realIp = headers.get('x-real-ip')?.trim()
	if (realIp && isValidIp(realIp)) return realIp

	return 'unknown'
}

// In-memory sliding-window store: maps key -> sorted list of request timestamps (ms).
const memoryStore = new Map<string, number[]>()

export function resetRateLimitForTests(): void {
	memoryStore.clear()
}

function evictIfNeeded(maxWindowMs: number, now: number): void {
	if (memoryStore.size < MAX_TRACKED_KEYS) return

	// First pass: drop keys whose latest timestamp is already outside the longest window.
	for (const [k, timestamps] of memoryStore) {
		const latest = timestamps[timestamps.length - 1]
		if (latest === undefined || now - latest >= maxWindowMs) {
			memoryStore.delete(k)
		}
		if (memoryStore.size < MAX_TRACKED_KEYS) return
	}

	// Second pass: LRU eviction (oldest inserted/touched entry first).
	while (memoryStore.size >= MAX_TRACKED_KEYS) {
		const oldestKey = memoryStore.keys().next().value
		if (oldestKey === undefined) break
		memoryStore.delete(oldestKey)
	}
}

function checkMemoryRateLimit(
	key: string,
	burst: RateLimitWindow,
	sustained: RateLimitWindow,
	now: number,
): RateLimitResult {
	const maxWindowMs = Math.max(burst.windowMs, sustained.windowMs)
	const existing = memoryStore.get(key) ?? []
	const active = existing.filter(ts => now - ts < maxWindowMs)

	const burstHits = active.filter(ts => now - ts < burst.windowMs)
	const sustainedHits = active.filter(ts => now - ts < sustained.windowMs)

	const burstExceeded = burstHits.length >= burst.max
	const sustainedExceeded = sustainedHits.length >= sustained.max

	if (burstExceeded || sustainedExceeded) {
		// Refresh LRU position without adding a new timestamp.
		memoryStore.delete(key)
		memoryStore.set(key, active)

		let retryMs = 1000
		if (burstExceeded && burstHits.length > 0) {
			retryMs = Math.max(retryMs, burstHits[0] + burst.windowMs - now)
		}
		if (sustainedExceeded && sustainedHits.length > 0) {
			retryMs = Math.max(retryMs, sustainedHits[0] + sustained.windowMs - now)
		}

		return {
			allowed: false,
			retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1000)),
			remaining: 0,
		}
	}

	if (!memoryStore.has(key)) {
		evictIfNeeded(maxWindowMs, now)
	} else {
		memoryStore.delete(key)
	}

	active.push(now)
	memoryStore.set(key, active)

	const remainingBurst = burst.max - (burstHits.length + 1)
	const remainingSustained = sustained.max - (sustainedHits.length + 1)

	return {
		allowed: true,
		retryAfterSeconds: 0,
		remaining: Math.max(0, Math.min(remainingBurst, remainingSustained)),
	}
}

type UpstashPipelineEntry = { result?: number | string | null; error?: string }

async function checkUpstashWindow(
	url: string,
	token: string,
	key: string,
	window: RateLimitWindow,
	now: number,
): Promise<{ exceeded: boolean; retryAfterSeconds: number; remaining: number }> {
	const bucket = Math.floor(now / window.windowMs)
	const redisKey = `sc:rl:dir:${key}:${window.windowMs}:${bucket}`
	const response = await fetch(`${url.replace(/\/+$/, '')}/pipeline`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify([
			['SET', redisKey, '0', 'PX', String(window.windowMs), 'NX'],
			['INCR', redisKey],
			['PTTL', redisKey],
		]),
		cache: 'no-store',
	})

	if (!response.ok) {
		throw new Error(`Upstash HTTP ${response.status}`)
	}

	const data = (await response.json()) as UpstashPipelineEntry[]
	if (!Array.isArray(data) || data.length < 3) {
		throw new Error('Unexpected Upstash pipeline response')
	}

	const count = Number(data[1]?.result)
	const pttl = Number(data[2]?.result)
	if (!Number.isFinite(count)) {
		throw new Error('Invalid Upstash INCR result')
	}

	const ttlMs = Number.isFinite(pttl) && pttl > 0 ? pttl : window.windowMs
	if (count > window.max) {
		return {
			exceeded: true,
			retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)),
			remaining: 0,
		}
	}

	return {
		exceeded: false,
		retryAfterSeconds: 0,
		remaining: Math.max(0, window.max - count),
	}
}

export async function checkDirectionsRateLimit(
	key: string,
	now: number = Date.now(),
): Promise<RateLimitResult> {
	const { burst, sustained } = getDirectionsRateLimits()
	const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim()
	const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()

	if (upstashUrl && upstashToken) {
		try {
			const [burstRes, sustainedRes] = await Promise.all([
				checkUpstashWindow(upstashUrl, upstashToken, key, burst, now),
				checkUpstashWindow(upstashUrl, upstashToken, key, sustained, now),
			])

			if (burstRes.exceeded || sustainedRes.exceeded) {
				return {
					allowed: false,
					retryAfterSeconds: Math.max(burstRes.retryAfterSeconds, sustainedRes.retryAfterSeconds, 1),
					remaining: 0,
				}
			}

			return {
				allowed: true,
				retryAfterSeconds: 0,
				remaining: Math.min(burstRes.remaining, sustainedRes.remaining),
			}
		} catch {
			// Fall back to in-memory limiter if Upstash is unreachable.
		}
	}

	return checkMemoryRateLimit(key, burst, sustained, now)
}
