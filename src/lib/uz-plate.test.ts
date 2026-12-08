import { describe, expect, it } from 'vitest'

import { parseUzPlate } from '@/lib/uz-plate'

describe('parseUzPlate', () => {
	it('parses private Uzbek plates into region and body', () => {
		expect(parseUzPlate('01A123AA')).toEqual({ region: '01', body: 'A 123 AA' })
		expect(parseUzPlate('01 a 777 aa')).toEqual({ region: '01', body: 'A 777 AA' })
	})

	it('parses legal/organization plates into region and body', () => {
		expect(parseUzPlate('01123AAA')).toEqual({ region: '01', body: '123 AAA' })
		expect(parseUzPlate('10 456 BBB')).toEqual({ region: '10', body: '456 BBB' })
	})

	it('handles partial and empty inputs gracefully', () => {
		expect(parseUzPlate('')).toBeNull()
		expect(parseUzPlate(null)).toBeNull()
		expect(parseUzPlate(undefined)).toBeNull()
		expect(parseUzPlate('01A')).toEqual({ region: '01', body: 'A' })
		expect(parseUzPlate('01')).toEqual({ region: '01', body: '' })
		expect(parseUzPlate('A')).toEqual({ region: '', body: 'A' })
	})
})
