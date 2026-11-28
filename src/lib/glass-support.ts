// Capability gate for the refracting LiquidGlass lens.
//
// The lens is an SVG <feDisplacementMap> referenced from `backdrop-filter:
// url(#id)`. Only Chromium composites SVG filters into backdrop-filter; Safari
// (every iOS browser is WebKit) and Firefox ignore the url() reference, so
// they keep the plain `.glass-panel` blur — which is the right Apple look
// anyway. Kept pure so it can be unit-tested without a DOM.

export interface GlassEnv {
	/** UA is a Chromium-based browser that is not iOS WebKit. */
	isChromium: boolean
	/** `backdrop-filter` (or the -webkit- prefix) parses. */
	hasBackdropFilter: boolean
	reducedMotion: boolean
	reducedTransparency: boolean
}

export function shouldUseRefraction(env: GlassEnv): boolean {
	return (
		env.isChromium &&
		env.hasBackdropFilter &&
		!env.reducedMotion &&
		!env.reducedTransparency
	)
}

// iOS Chrome/Edge ("CriOS", "EdgiOS") report Chrome-like UAs but run WebKit,
// so they must not count as Chromium.
export function isChromiumUserAgent(userAgent: string): boolean {
	if (/\b(CriOS|EdgiOS|FxiOS|iPhone|iPad|iPod)\b/.test(userAgent)) return false
	return /\b(Chrome|Chromium|Edg)\//.test(userAgent)
}
