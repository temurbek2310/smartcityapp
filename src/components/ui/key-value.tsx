import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

// the reference design's .kv — the label/value rows that make up every price breakdown,
// ticket summary and receipt. Rows draw their own divider between siblings,
// so the list needs no separators of its own.
export function KeyValueList({
	className,
	children,
}: {
	className?: string
	children?: ReactNode
}) {
	return <div className={className}>{children}</div>
}

export function KeyValue({
	label,
	value,
	className,
}: {
	label: ReactNode
	value: ReactNode
	className?: string
}) {
	return (
		<div
			className={cn(
				'flex min-h-[44px] items-center justify-between gap-3 px-4 py-3 text-[15px] leading-[1.4] [&+&]:border-t [&+&]:border-hairline',
				className,
			)}
		>
			<span className='shrink-0 text-ink-2'>{label}</span>
			<b className='min-w-0 text-right font-medium text-ink tabular'>{value}</b>
		</div>
	)
}
