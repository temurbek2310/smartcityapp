import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

// An inset grouped list: label on the left in secondary ink, value on the
// right, hairline dividers between rows. Values are `tabular` so times,
// durations and prices line up and do not jitter as they change.
export type InsetRow = {
	label: string
	value: ReactNode
	// Rows with a falsy `show` are dropped (a booking without bay data has no
	// «Joy» row rather than an empty one).
	show?: boolean
	// The row that sums the others up.
	strong?: boolean
}

export function InsetRows({
	rows,
	className,
}: {
	rows: InsetRow[]
	className?: string
}) {
	const visible = rows.filter(row => row.show !== false)
	return (
		<dl className={cn('divide-y divide-hairline text-[15px] leading-[1.4]', className)}>
			{visible.map(row => (
				<div
					key={row.label}
					className='flex min-h-[44px] items-center justify-between gap-3 py-3'
				>
					<dt className='shrink-0 text-ink-2'>{row.label}</dt>
					<dd
						className={cn(
							'min-w-0 text-right text-ink tabular',
							row.strong ? 'font-semibold' : 'font-medium',
						)}
					>
						{row.value}
					</dd>
				</div>
			))}
		</dl>
	)
}
