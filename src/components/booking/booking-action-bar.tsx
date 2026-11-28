import type { ReactNode } from 'react'

import { LiquidGlass } from '@/components/ui/liquid-glass'

// The sticky bottom bar of the booking screens. Glass only here and in the
// top bar: the content between them stays on solid surfaces. The 3-tab dock
// is hidden on these routes, so the bar owns the bottom edge and the safe
// area itself.
export function BookingActionBar({ children }: { children: ReactNode }) {
	return (
		<LiquidGlass
			className='fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md space-y-2 border-t border-hairline px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]'
			radius={0}
		>
			{children}
		</LiquidGlass>
	)
}
