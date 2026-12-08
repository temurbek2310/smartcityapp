'use client'

import { Ticket } from 'lucide-react'

import { EmptyState } from '@/components/ui/empty-state'

// What /reservation, /session and /receipt show for an id that names no
// booking — a mistyped link, or a booking from another device (there is no
// backend to fetch it from). Calm, and one way out: the list of bookings.
export function BookingNotFound() {
	return (
		<div className='-mx-4 -mt-5 flex min-h-dvh flex-col items-center justify-center bg-canvas px-4'>
			<EmptyState
				icon={Ticket}
				title='Bron topilmadi'
				text='Bu havola noto‘g‘ri yoki bron bu qurilmada saqlanmagan.'
				href='/parking'
				action='Bronlarimga o‘tish'
			/>
		</div>
	)
}
