'use client'

import { CircleParking, Map as MapIcon, UserRound, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { LiquidGlass } from '@/components/ui/liquid-glass'
import { useApp } from '@/context/app-context'
import { cn } from '@/lib/cn'
import { activeNavTab, isNavHidden, type NavTabId } from '@/lib/nav-visibility'
import { isLiveReservation } from '@/lib/reservation'

// V1 has three places to be: the map (search, parking, routes), the bookings
// list and the profile. Floating Apple-style dock; it steps aside on focused
// flows (see lib/nav-visibility.ts).
const TABS: { id: NavTabId; href: string; label: string; icon: LucideIcon }[] = [
	{ id: 'map', href: '/map', label: 'Xarita', icon: MapIcon },
	{ id: 'bookings', href: '/parking', label: 'Bronlar', icon: CircleParking },
	{ id: 'profile', href: '/profile', label: 'Profil', icon: UserRound },
]

export function BottomNavigation() {
	const pathname = usePathname()
	const { reservations } = useApp()

	if (isNavHidden(pathname)) return null

	const active = activeNavTab(pathname)
	const activeIndex = TABS.findIndex(tab => tab.id === active)
	const hasLiveBooking = reservations.some(isLiveReservation)

	return (
		<div className='pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom))] z-50 mx-auto w-full max-w-md px-4'>
			<LiquidGlass
				as='nav'
				aria-label='Asosiy menyu'
				radius={28}
				className='pointer-events-auto shadow-float'
			>
				<div className='relative p-2'>
					{activeIndex >= 0 && (
						<div
							aria-hidden='true'
							className='pointer-events-none absolute inset-2 grid grid-cols-3 gap-1'
						>
							<span
								className='rounded-full bg-accent-soft transition-transform duration-300 ease-(--ease-ios-spring) motion-reduce:transition-none'
								style={{
									transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 4}px))`,
								}}
							/>
						</div>
					)}
					<ul className='relative z-10 grid h-[44px] grid-cols-3 items-center gap-1'>
						{TABS.map(tab => {
							const selected = active === tab.id
							const Icon = tab.icon
							return (
								<li key={tab.id}>
									<Link
										href={tab.href}
										aria-current={selected ? 'page' : undefined}
										className={cn(
											'relative flex min-h-[44px] w-full items-center justify-center gap-1 rounded-full text-[13px] transition-colors duration-200 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
											selected
												? 'font-semibold text-accent'
												: 'font-medium text-ink-2',
										)}
									>
										<span className='relative inline-flex shrink-0'>
											<Icon className='size-5 shrink-0' strokeWidth={1.75} />
											{tab.id === 'bookings' && hasLiveBooking && (
												<span
													className='absolute -right-0.5 -top-0.5 size-2 rounded-full bg-ok ring-2 ring-surface'
													role='img'
													aria-label='Faol bron bor'
												/>
											)}
										</span>
										<span>{tab.label}</span>
									</Link>
								</li>
							)
						})}
					</ul>
				</div>
			</LiquidGlass>
		</div>
	)
}
