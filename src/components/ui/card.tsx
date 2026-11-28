import type { ElementType, ReactNode } from 'react'

import { cn } from '@/lib/cn'

import { LiquidGlass } from './liquid-glass'

// Layout variants (unchanged names):
//   raised — padded card with a soft shadow
//   flat   — padded, no shadow
//   bare   — no padding and clipped, for cards whose first child is a
//            full-bleed photo or a list that draws its own dividers
type CardVariant = 'raised' | 'flat' | 'bare'

// Optional surface treatment, independent of the layout variant:
//   solid    — bg-surface (what every card already is)
//   elevated — bg-elevated with the float shadow, for cards that sit above
//              other cards
//   glass    — translucent LiquidGlass over the map / content behind it.
//              Use sparingly (floating cards over the map), never in lists.
// Omitted, the card renders exactly as before.
type CardSurface = 'solid' | 'elevated' | 'glass'

const BASE = 'rounded-card border-[0.5px] border-hairline'

const VARIANTS: Record<CardVariant, string> = {
	raised: 'shadow-card p-3.5',
	flat: 'p-3.5',
	bare: 'shadow-card overflow-hidden',
}

const SURFACES: Record<Exclude<CardSurface, 'glass'>, string> = {
	solid: 'bg-surface',
	elevated: 'bg-elevated shadow-float',
}

export function Card({
	variant = 'raised',
	surface,
	as: Tag = 'div',
	className,
	children,
	...rest
}: {
	variant?: CardVariant
	surface?: CardSurface
	as?: ElementType
	className?: string
	children?: ReactNode
} & Record<string, unknown>) {
	if (surface === 'glass') {
		return (
			<LiquidGlass
				as={Tag}
				radius={18}
				className={cn(VARIANTS[variant], 'shadow-float', className)}
				{...rest}
			>
				{children}
			</LiquidGlass>
		)
	}

	return (
		<Tag
			className={cn(
				BASE,
				SURFACES[surface ?? 'solid'],
				VARIANTS[variant],
				className,
			)}
			{...rest}
		>
			{children}
		</Tag>
	)
}
