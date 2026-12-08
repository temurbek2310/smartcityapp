import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

// the reference design's .sec-head — the title row above every section, with an
// optional count badge and a trailing action link.
export function SectionHeader({
	title,
	count,
	action,
	onAction,
	href,
	className,
}: {
	title: ReactNode
	count?: number
	action?: ReactNode
	onAction?: () => void
	href?: string
	className?: string
}) {
	return (
		<div
			className={cn('flex items-baseline justify-between gap-3 px-1', className)}
		>
			<h2 className='m-0 flex items-baseline gap-2 text-[12px] leading-[1.3] font-semibold uppercase tracking-[0.04em] text-ink-3'>
				{title}
				{count !== undefined && (
					<span className='text-[12px] font-semibold text-ink-3 tabular'>{count}</span>
				)}
			</h2>

			{action &&
				(href ? (
					<a
						href={href}
						className='flex items-center gap-0.5 text-[13px] font-medium text-accent'
					>
						{action}
					</a>
				) : (
					<button
						type='button'
						onClick={onAction}
						className='flex items-center gap-0.5 text-[13px] font-medium text-accent'
					>
						{action}
					</button>
				))}
		</div>
	)
}
