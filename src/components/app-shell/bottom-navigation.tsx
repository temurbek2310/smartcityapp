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
	const hasLiveBooking = reservations.some(isLiveReservation)

	return (
		<div className='pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom))] z-50 mx-auto w-full max-w-md px-4'>
			<LiquidGlass
				as='nav'
				aria-label='Asosiy menyu'
				radius={28}
				className='pointer-events-auto shadow-float'
			>
				<ul className='grid h-[60px] grid-cols-3 items-center gap-1 p-2'>
					{TABS.map(tab => {
						const selected = active === tab.id
						const Icon = tab.icon
						return (
							<li key={tab.id}>
								<Link
									href={tab.href}
									aria-current={selected ? 'page' : undefined}
									className={cn(
										'relative flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full text-[13px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
										selected
											? 'bg-accent-soft font-semibold text-accent'
											: 'font-medium text-ink-2',
									)}
								>
									<Icon className='size-5' />
									<span>{tab.label}</span>
									{tab.id === 'bookings' && hasLiveBooking && (
										<span
											className='absolute right-3 top-2.5 size-2 rounded-full bg-ok ring-2 ring-surface'
											role='img'
											aria-label='Faol bron bor'
										/>
									)}
								</Link>
							</li>
						)
					})}
				</ul>
			</LiquidGlass>
		</div>
	)
}
