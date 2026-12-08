'use client'

import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'

// The floating chrome of the three booking screens: a circular glass back
// button, a centred title and an optional circular glass action. It is the
// only glass at the top of the screen — everything the customer reads sits on
// solid cards below it. Same shape as the bar on /parking/[id].
export function BookingTopBar({
	onBack,
	backLabel = 'Ortga',
	children,
	action,
}: {
	onBack: () => void
	backLabel?: string
	// The centre: a title, and usually a second line under it.
	children: ReactNode
	// A `Button variant='glass' radius={999} className='size-11 px-0'`.
	action?: ReactNode
}) {
	return (
		<div className='sticky top-0 z-20 grid grid-cols-[44px_1fr_44px] items-center gap-2 border-b border-hairline/60 bg-canvas/80 px-4 pb-2 pt-[calc(10px+env(safe-area-inset-top))] backdrop-blur-md'>
			<Button
				variant='glass'
				radius={999}
				aria-label={backLabel}
				className='size-11 shrink-0 px-0'
				onClick={onBack}
			>
				<ChevronLeft className='size-5 shrink-0' strokeWidth={1.75} />
			</Button>

			<div className='flex min-w-0 flex-col items-center text-center'>
				{children}
			</div>

			{/* Keeps the centre truly centred when a screen has no action. */}
			{action ?? <span aria-hidden='true' className='size-11 shrink-0' />}
		</div>
	)
}

// A round glass icon button for BookingTopBar's `action` slot.
export function TopBarAction({
	label,
	onClick,
	children,
}: {
	label: string
	onClick: () => void
	children: ReactNode
}) {
	return (
		<Button
			variant='glass'
			radius={999}
			aria-label={label}
			className='size-11 shrink-0 px-0 text-ink'
			onClick={onClick}
		>
			{children}
		</Button>
	)
}
