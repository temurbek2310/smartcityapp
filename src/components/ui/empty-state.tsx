import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'

// Unified calm empty / not-found state: icon badge, balanced title, 1-line
// description, and a single clear exit action (either a link or a callback).
export function EmptyState({
	icon: Icon,
	title,
	text,
	href,
	onAction,
	action,
	compact = false,
	className,
}: {
	icon: LucideIcon
	title: string
	text: string
	href?: string
	onAction?: () => void
	action: string
	compact?: boolean
	className?: string
}) {
	return (
		<div
			className={cn(
				'flex flex-col items-center text-center',
				compact ? 'px-4 py-6' : 'px-4 py-12',
				className,
			)}
		>
			<span className='grid size-14 place-items-center rounded-2xl bg-surface-2 text-ink-2'>
				<Icon className='size-7 shrink-0' strokeWidth={1.6} />
			</span>
			<h2 className='mt-4 text-[17px] leading-[1.25] font-semibold text-balance text-ink'>
				{title}
			</h2>
			<p className='mt-1.5 max-w-[260px] text-[14px] leading-[1.4] text-ink-2'>
				{text}
			</p>
			{href ? (
				<Link
					href={href}
					className='mt-5 inline-flex h-[44px] min-h-[44px] items-center justify-center rounded-button bg-accent px-5 text-[15px] font-semibold text-ink-inv shadow-[0_4px_12px_rgb(0_122_255/.25)] transition-transform duration-150 ease-(--ease-ios-spring) active:scale-[0.98] motion-reduce:transition-none'
				>
					{action}
				</Link>
			) : onAction ? (
				<Button variant='primary' size='md' className='mt-5' onClick={onAction}>
					{action}
				</Button>
			) : null}
		</div>
	)
}
