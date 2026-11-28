'use client'

import { destinationOptions } from '@/lib/route-endpoints'

// Search mode's list: the saved landmarks while nothing is typed, then — as
// you type — places and parking from the same catalogs the map plots
// (destinationOptions). Every row is somewhere the app can route to.
export function SearchPanel({
	query,
	currentLocationLabel,
	onPick,
}: {
	query: string
	currentLocationLabel: string
	onPick: (id: string) => void
}) {
	const options = destinationOptions({
		query,
		currentLocationLabel,
		// The route always starts from the customer's own position.
		excludeId: 'me',
	})

	return (
		<div className='pb-1'>
			<h3 className='pb-2 text-[13px] font-semibold uppercase tracking-wide text-ink-3'>
				{query.trim() ? 'Natijalar' : 'Mashhur joylar'}
			</h3>
			{options.length === 0 ? (
				<p className='rounded-card bg-surface-2 p-4 text-center text-[13.5px] text-ink-2'>
					Hech narsa topilmadi
				</p>
			) : (
				<ul className='divide-y divide-hairline'>
					{options.map(option => {
						const Icon = option.icon
						return (
							<li key={option.id}>
								<button
									type='button'
									onClick={() => onPick(option.id)}
									className='flex min-h-[56px] w-full items-center gap-3 py-2 text-left'
								>
									<span className='grid size-10 shrink-0 place-items-center rounded-control bg-surface-2 text-ink-2'>
										<Icon className='size-5' />
									</span>
									<span className='min-w-0 flex-1'>
										<span className='block truncate text-[15px] font-semibold text-ink'>
											{option.title}
										</span>
										{option.subtitle && (
											<span className='block truncate text-[12.5px] text-ink-2'>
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
