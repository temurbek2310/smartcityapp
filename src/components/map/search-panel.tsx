'use client'

import { SearchX } from 'lucide-react'

import { EmptyState } from '@/components/ui/empty-state'
import { destinationOptions } from '@/lib/route-endpoints'

// Search mode's list: the saved landmarks while nothing is typed, then — as
// you type — places and parking from the same catalogs the map plots
// (destinationOptions). Every row is somewhere the app can route to.
export function SearchPanel({
	query,
	currentLocationLabel,
	onPick,
	onClearQuery,
}: {
	query: string
	currentLocationLabel: string
	onPick: (id: string) => void
	onClearQuery?: () => void
}) {
	const options = destinationOptions({
		query,
		currentLocationLabel,
		// The route always starts from the customer's own position.
		excludeId: 'me',
	})

	return (
		<div className='space-y-2 pb-1'>
			<h3 className='px-1 text-[12px] leading-[1.3] font-semibold uppercase tracking-[0.04em] text-ink-3'>
				{query.trim() ? 'Natijalar' : 'Mashhur joylar'}
			</h3>
			{options.length === 0 ? (
				<EmptyState
					compact
					icon={SearchX}
					title='Hech narsa topilmadi'
					text='Boshqa manzil yoki parking nomini kiriting.'
					onAction={onClearQuery}
					action='Qidiruvni tozalash'
				/>
			) : (
				<ul className='divide-y divide-hairline'>
					{options.map(option => {
						const Icon = option.icon
						return (
							<li key={option.id}>
								<button
									type='button'
									onClick={() => onPick(option.id)}
									className='flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left'
								>
									<span className='grid size-10 shrink-0 place-items-center rounded-control bg-surface-2 text-ink-2'>
										<Icon className='size-5' />
									</span>
									<span className='min-w-0 flex-1'>
										<span className='block truncate text-[15px] leading-[1.3] font-semibold text-ink'>
											{option.title}
										</span>
										{option.subtitle && (
											<span className='mt-0.5 block truncate text-[13px] leading-[1.35] text-ink-2'>
												{option.subtitle}
											</span>
										)}
									</span>
								</button>
							</li>
						)
					})}
				</ul>
			)}
		</div>
	)
}
