import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { cn } from '@/lib/cn'

// Filter / category / single-select pill. Put a row of these inside
// HorizontalRail. Deliberately lightweight: no LiquidGlass, no SVG filter —
// there can be dozens on screen.
//
// `active` is the selected state (accent fill) and is unchanged. `tone` is
// new and additive: it tints an *unselected* chip with a soft semantic colour
// (e.g. a status chip). Default `neutral` is the old look.
type ChipTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger'

const TONES: Record<ChipTone, string> = {
	neutral: 'border-hairline bg-surface text-ink-2',
	accent: 'border-transparent bg-accent-soft text-accent',
	ok: 'border-transparent bg-ok-soft text-ok',
	warn: 'border-transparent bg-warn-soft text-warn',
	danger: 'border-transparent bg-danger-soft text-danger',
}

// The same tinted pill for a status that is only read, never pressed
// («Kutilmoqda», «Faol sessiya»). Chip is a <button>; a label that cannot be
// pressed should not be a tab stop or a pointer target.
export function StatusPill({
	tone = 'neutral',
	className,
	children,
}: {
	tone?: ChipTone
	className?: string
	children?: ReactNode
}) {
	return (
		<span
			className={cn(
				'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-chip border px-3 text-[13px] font-medium tabular transition-colors duration-300',
				TONES[tone],
				className,
			)}
		>
			{children}
		</span>
	)
}

export function Chip({
	active = false,
	tone = 'neutral',
	className,
	children,
	type = 'button',
	...rest
}: {
	active?: boolean
	tone?: ChipTone
	children?: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>) {
	return (
		<button
			type={type}
			className={cn(
				// h-9 keeps the old footprint; hit-44 extends the tap area to 44px.
				'hit-44 flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-chip border px-3.5 text-[13px] font-medium tabular transition-[transform,background-color,border-color,color] duration-200 ease-(--ease-ios-spring) active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
				active ? 'border-accent bg-accent text-ink-inv' : TONES[tone],
				className,
			)}
			{...rest}
		>
			{children}
		</button>
	)
}
