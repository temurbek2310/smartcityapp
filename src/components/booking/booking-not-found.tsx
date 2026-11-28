'use client'

import { Ticket } from 'lucide-react'
import { useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'

// What /reservation, /session and /receipt show for an id that names no
// booking — a mistyped link, or a booking from another device (there is no
// backend to fetch it from). Calm, and one way out: the list of bookings.
export function BookingNotFound() {
	const router = useRouter()
	return (
		<div className='-mx-5 -mt-6 flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-center'>
			<span className='grid size-14 place-items-center rounded-card bg-surface-2 text-ink-2'>
				<Ticket className='size-7' />
			</span>
			<h1 className='mt-4 text-[20px] font-semibold tracking-tight text-ink'>
				Bron topilmadi
			</h1>
			<p className='mt-2 max-w-72 text-[15px] leading-6 text-ink-2'>
				Bu havola noto‘g‘ri yoki bron bu qurilmada saqlanmagan.
			</p>
			<Button
				variant='primary'
				size='lg'
				className='mt-6'
				onClick={() => router.push('/parking')}
			>
				Bronlarimga qaytish
			</Button>
		</div>
	)
}
