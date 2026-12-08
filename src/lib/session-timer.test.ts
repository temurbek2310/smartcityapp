import { describe, expect, it } from 'vitest'

import {
	SESSION_WARN_MS,
	parkedMinutes,
	sessionProgress,
	sessionTone,
	stayLabel,
} from './session-timer'

describe('sessionTone', () => {
	it('is ok while there is plenty of time', () => {
		expect(sessionTone(2 * 3_600_000)).toBe('ok')
	})

	it('stays ok at exactly ten minutes and warns just inside them', () => {
		expect(sessionTone(SESSION_WARN_MS)).toBe('ok')
		expect(sessionTone(SESSION_WARN_MS - 1)).toBe('warn')
	})

	it('warns right up to the last millisecond', () => {
		expect(sessionTone(1)).toBe('warn')
	})

	it('is danger at zero and in overtime', () => {
		expect(sessionTone(0)).toBe('danger')
		expect(sessionTone(-1)).toBe('danger')
		expect(sessionTone(-3 * 3_600_000)).toBe('danger')
	})

	// +1 soat moves endAt by an hour; the tone follows the new remainder.
	it('drops back to ok once an extension pushes the end out', () => {
		const remaining = 4 * 60_000
		expect(sessionTone(remaining)).toBe('warn')
		expect(sessionTone(remaining + 3_600_000)).toBe('ok')
	})
})

describe('sessionProgress', () => {
	const start = Date.parse('2026-09-11T07:00:00.000Z')
	const end = Date.parse('2026-09-11T09:00:00.000Z')

	it('runs from 0 at entry to 1 at the end', () => {
		expect(sessionProgress(start, end, start)).toBe(0)
		expect(sessionProgress(start, end, start + 3_600_000)).toBe(0.5)
		expect(sessionProgress(start, end, end)).toBe(1)
	})

	it('clamps overtime and a clock behind the entry', () => {
		expect(sessionProgress(start, end, end + 3_600_000)).toBe(1)
		expect(sessionProgress(start, end, start - 60_000)).toBe(0)
	})

	it('draws an empty bar for an unusable window', () => {
		expect(sessionProgress(end, start, start)).toBe(0)
		expect(sessionProgress(start, start, start)).toBe(0)
		expect(sessionProgress(Number.NaN, end, start)).toBe(0)
		expect(sessionProgress(start, end, Number.NaN)).toBe(0)
	})
})

describe('parkedMinutes', () => {
	it('is the whole minutes between entry and exit', () => {
		expect(
			parkedMinutes('2026-09-11T07:00:00.000Z', '2026-09-11T09:15:59.000Z'),
		).toBe(135)
	})

	it('is null when either end is missing, unreadable or out of order', () => {
		expect(parkedMinutes(undefined, '2026-09-11T09:00:00.000Z')).toBeNull()
		expect(parkedMinutes('2026-09-11T07:00:00.000Z', undefined)).toBeNull()
		expect(parkedMinutes('nope', '2026-09-11T09:00:00.000Z')).toBeNull()
		expect(
			parkedMinutes('2026-09-11T09:00:00.000Z', '2026-09-11T07:00:00.000Z'),
		).toBeNull()
	})
})

	describe('stayLabel', () => {
	it.each([
		[135, '2 soat 15 daqiqa'],
		[45, '45 daqiqa'],
		[180, '3 soat'],
		[61, '1 soat 1 daqiqa'],
		[0, '1 daqiqadan kam'],
		[-5, '1 daqiqadan kam'],
	])('prints %d minutes as «%s»', (minutes, label) => {
		expect(stayLabel(minutes)).toBe(label)
	})
})

import { sessionProgressRatio } from '@/lib/session-timer'

describe('sessionProgressRatio', () => {
	it('starts at 1, depletes linearly, and clamps to [0, 1]', () => {
		const start = 1_000_000
		const end = start + 3_600_000
		expect(sessionProgressRatio(start, end, start - 500)).toBe(1)
		expect(sessionProgressRatio(start, end, start)).toBe(1)
		expect(sessionProgressRatio(start, end, start + 1_800_000)).toBe(0.5)
		expect(sessionProgressRatio(start, end, end)).toBe(0)
		expect(sessionProgressRatio(start, end, end + 60_000)).toBe(0)
		expect(sessionProgressRatio(end, start, start)).toBe(0)
	})
})
