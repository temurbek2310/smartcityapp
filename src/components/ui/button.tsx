import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { cn } from '@/lib/cn'

import { LiquidGlass } from './liquid-glass'

// Apple HIG button. `ghost` (a surface-2 fill, used for secondary actions
// inside sheets) remains the default, exactly as before.
//
// Variants added on top of the original three: `secondary` (tinted accent),
// `danger` / `destructive` (filled red) and `glass` (translucent LiquidGlass,
// for floating map controls such as recenter / back). The old `danger`
// boolean still works: it turns `primary` red and tints the others.
type ButtonVariant =
	| 'primary'
	| 'secondary'
	| 'outline'
	| 'ghost'
	| 'danger'
	| 'destructive'
	| 'glass'
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

// md/lg meet the 44pt HIG minimum on their own. xs/sm keep their compact
// look, but `hit-44` extends the tappable area to 44px without moving layout.
const SIZES: Record<ButtonSize, string> = {
	lg: 'h-[52px] min-h-[44px] px-6 text-[15px] rounded-button',
	md: 'h-11 min-h-[44px] px-[18px] text-[15px] rounded-button',
	sm: 'hit-44 h-[34px] px-[13px] text-[13px] rounded-control',
	xs: 'hit-44 h-7 px-2.5 text-xs rounded-lg',
}

const HOVER = '[@media(hover:hover)]:hover:'

const VARIANTS: Record<Exclude<ButtonVariant, 'glass'>, string> = {
	primary: `bg-accent text-ink-inv shadow-[0_4px_12px_rgb(0_122_255/.25)] ${HOVER}bg-accent-hover`,
	secondary: 'bg-accent-soft text-accent',
	outline: 'bg-surface border border-hairline-strong text-ink',
	ghost: 'bg-surface-2 text-ink',
	danger: 'bg-danger text-ink-inv',
	destructive: 'bg-danger text-ink-inv',
}

const BASE =
	'inline-flex items-center justify-center gap-[7px] font-semibold tabular transition-transform duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function Button({
	variant = 'ghost',
	size = 'md',
	block = false,
	danger = false,
	radius = 14,
	disabled,
	className,
	children,
	type = 'button',
	...rest
}: {
	variant?: ButtonVariant
	size?: ButtonSize
	block?: boolean
	// Tints destructive actions rather than needing a variant: turns `primary`
	// red and colours the other variants' text.
	danger?: boolean
	// Corner radius for the `glass` variant only (the lens needs it in px).
	// Pass a large number (e.g. 999) for a circular floating control.
	radius?: number
	children?: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>) {
	if (variant === 'glass') {
		return (
			<LiquidGlass
				as='button'
				type={type}
				radius={radius}
				disabled={disabled}
				className={cn(
					BASE,
					SIZES[size],
					'text-ink',
					block && 'flex w-full',
					danger && 'text-danger',
					className,
				)}
				{...rest}
			>
				{children}
			</LiquidGlass>
		)
	}

	// Pick one fill rather than stacking two bg-* utilities: which one won
	// would depend on stylesheet order, not on class order.
	const dangerPrimary = danger && variant === 'primary'
	const fill = dangerPrimary
		? 'bg-danger text-ink-inv'
		: VARIANTS[variant]

	return (
		<button
			type={type}
			disabled={disabled}
			className={cn(
				BASE,
				SIZES[size],
				fill,
				block && 'flex w-full',
				danger && !dangerPrimary && variant !== 'danger' && 'text-danger',
				className,
			)}
			{...rest}
		>
			{children}
		</button>
	)
}
