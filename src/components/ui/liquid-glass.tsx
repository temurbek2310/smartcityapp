'use client'

import {
	useEffect,
	useId,
	useMemo,
	useState,
	useSyncExternalStore,
	type ComponentPropsWithoutRef,
	type CSSProperties,
	type ElementType,
	type ReactNode,
} from 'react'

import { cn } from '@/lib/cn'
import { buildDisplacementMap } from '@/lib/glass-map'
import { isChromiumUserAgent, shouldUseRefraction } from '@/lib/glass-support'

// Selective "liquid glass" surface for floating map controls, glass cards,
// floating bars and glass sheets. Not for list rows or chips.
//
// How it works (no third-party library — dashersw/liquid-glass-js can't
// refract a live WebGL canvas and the npm package of that name appends
// position:fixed nodes to <body>, neither of which suits a 2GIS map screen):
//   - an inline SVG <filter> with <feDisplacementMap> fed by a generated
//     bezel map, applied through `backdrop-filter: url(#id)` on an absolutely
//     positioned layer, so it bends whatever is actually painted behind the
//     element — including the live map canvas;
//   - everything is local to the element: no <body> nodes, no window listeners,
//     no animation loop; a ResizeObserver is the only observer and is
//     disconnected on unmount.
//
// Fallback is the plain `.glass-panel` backdrop-blur: used for SSR and the
// first client render (hydration-safe), browsers where SVG filters don't work
// inside backdrop-filter (Safari/iOS, Firefox), `disabled`, and whenever
// prefers-reduced-motion or prefers-reduced-transparency is on.
//
// Don't nest one LiquidGlass inside another: a backdrop-filter can't see
// through its parent's backdrop-filter.

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const REDUCED_TRANSPARENCY = '(prefers-reduced-transparency: reduce)'

function subscribe(onChange: () => void) {
	const queries = [REDUCED_MOTION, REDUCED_TRANSPARENCY].map(q =>
		window.matchMedia(q),
	)
	queries.forEach(q => q.addEventListener('change', onChange))
	return () => queries.forEach(q => q.removeEventListener('change', onChange))
}

function getSnapshot() {
	return shouldUseRefraction({
		isChromium: isChromiumUserAgent(navigator.userAgent),
		hasBackdropFilter:
			typeof CSS !== 'undefined' &&
			(CSS.supports('backdrop-filter', 'blur(1px)') ||
				CSS.supports('-webkit-backdrop-filter', 'blur(1px)')),
		reducedMotion: window.matchMedia(REDUCED_MOTION).matches,
		reducedTransparency: window.matchMedia(REDUCED_TRANSPARENCY).matches,
	})
}

// The server snapshot is also what hydration renders first, so SSR markup and
// the first client paint always agree (the fallback), then React upgrades.
const getServerSnapshot = () => false

// Keep the generated map small: it is stretched to the element size by
// feImage, and the bezel is a soft gradient so low resolution is invisible.
const MAP_MAX_SIDE = 256

function useLensMap(width: number, height: number, radius: number, enabled: boolean) {
	return useMemo(() => {
		if (!enabled || width < 2 || height < 2) return null
		const k = Math.min(1, MAP_MAX_SIDE / Math.max(width, height))
		const w = Math.max(2, Math.round(width * k))
		const h = Math.max(2, Math.round(height * k))
		const canvas = document.createElement('canvas')
		canvas.width = w
		canvas.height = h
		const ctx = canvas.getContext('2d')
		if (!ctx) return null
		const bytes = buildDisplacementMap({ width: w, height: h, radius: radius * k })
		ctx.putImageData(new ImageData(bytes, w, h), 0, 0)
		return canvas.toDataURL('image/png')
	}, [enabled, width, height, radius])
}

interface OwnProps {
	children?: ReactNode
	className?: string
	style?: CSSProperties
	/** Corner radius in px. */
	radius?: number
	/** Force the `.glass-panel` fallback (also disables a `button`). */
	disabled?: boolean
	/** Refraction strength in px of maximum displacement at the edge. Keep small for legibility. */
	scale?: number
	/** Blur in px applied behind the lens. */
	blur?: number
	/** 0–1 surface-colour veil over the lens (keeps text legible over a busy map). */
	tint?: number
}

export type LiquidGlassProps<T extends ElementType = 'div'> = OwnProps & {
	as?: T
} & Omit<ComponentPropsWithoutRef<T>, keyof OwnProps | 'as'>

export function LiquidGlass<T extends ElementType = 'div'>({
	as,
	children,
	className,
	style,
	radius = 18,
	disabled = false,
	scale = 14,
	blur = 12,
	tint = 0.35,
	...rest
}: LiquidGlassProps<T>) {
	const Tag: ElementType = as ?? 'div'
	const filterId = `lg-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

	const supported = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
	const [node, setNode] = useState<HTMLElement | null>(null)
	const [size, setSize] = useState({ w: 0, h: 0 })

	const refracting = supported && !disabled

	useEffect(() => {
		if (!node || !refracting) return
		const observer = new ResizeObserver(entries => {
			const box = entries[0]?.borderBoxSize?.[0]
			const w = Math.round(box?.inlineSize ?? node.offsetWidth)
			const h = Math.round(box?.blockSize ?? node.offsetHeight)
			setSize(prev => (prev.w === w && prev.h === h ? prev : { w, h }))
		})
		observer.observe(node)
		return () => observer.disconnect()
	}, [node, refracting])

	const mapUrl = useLensMap(size.w, size.h, radius, refracting)
	const lensOn = refracting && mapUrl !== null

	const wrapperStyle: CSSProperties = { borderRadius: radius, ...style }
	const buttonProps =
		Tag === 'button' && disabled ? { disabled: true } : undefined

	if (!lensOn) {
		return (
			<Tag
				ref={setNode}
				className={cn('glass-panel', className)}
				style={wrapperStyle}
				{...buttonProps}
				{...rest}
			>
				{children}
			</Tag>
		)
	}

	const filter = `url(#${filterId}) blur(${blur}px) saturate(165%)`
	return (
		<Tag
			ref={setNode}
			className={cn('lg-host border-[0.5px] border-hairline shadow-[var(--shadow-float)]', className)}
			style={wrapperStyle}
			{...rest}
		>
			<svg
				aria-hidden='true'
				focusable='false'
				width='0'
				height='0'
				style={{ position: 'absolute', pointerEvents: 'none' }}
			>
				<filter
					id={filterId}
					x='0'
					y='0'
					width={size.w}
					height={size.h}
					filterUnits='userSpaceOnUse'
					primitiveUnits='userSpaceOnUse'
					colorInterpolationFilters='sRGB'
				>
					<feImage
						href={mapUrl}
						x='0'
						y='0'
						width={size.w}
						height={size.h}
						preserveAspectRatio='none'
						result='map'
					/>
					<feDisplacementMap
						in='SourceGraphic'
						in2='map'
						scale={scale}
						xChannelSelector='R'
						yChannelSelector='G'
					/>
				</filter>
			</svg>
			<span
				aria-hidden='true'
				className='lg-lens'
				style={{
					borderRadius: 'inherit',
					backdropFilter: filter,
					WebkitBackdropFilter: filter,
					background: `linear-gradient(to bottom, var(--glass-scrim), transparent), color-mix(in srgb, var(--bg-surface) ${Math.round(tint * 100)}%, transparent)`,
					boxShadow:
						'inset 0 1px 0 0 var(--glass-specular), inset 0 0 0 .5px rgb(255 255 255 / .24)',
				}}
			/>
			{children}
		</Tag>
	)
}
