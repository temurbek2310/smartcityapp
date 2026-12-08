import { formatUzbekPlate, normalizeUzbekPlate, type PlateInput } from '@/lib/plate'

export type ParsedUzPlate = {
	region: string
	body: string
}

// Parses a plate into its 2-char region prefix (e.g. "01") and body ("A 123 AA"
// or "123 AAA"). Returns null when empty; partial/custom inputs fall back
// gracefully without dropping characters.
export function parseUzPlate(value: PlateInput): ParsedUzPlate | null {
	const formatted = formatUzbekPlate(value)
	if (!formatted) return null

	const spaceIndex = formatted.indexOf(' ')
	if (spaceIndex > 0) {
		return {
			region: formatted.slice(0, spaceIndex),
			body: formatted.slice(spaceIndex + 1),
		}
	}

	const raw = normalizeUzbekPlate(value)
	if (raw.length === 2 && /^\d{2}$/.test(raw)) {
		return { region: raw, body: '' }
	}

	return { region: '', body: formatted }
}
