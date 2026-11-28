import type { ReactNode } from 'react'

import { QrImage } from '@/components/ui/qr-image'
import type { BookingReference } from '@/lib/booking-qr'
import { cn } from '@/lib/cn'

// How a booking's QR is drawn, wherever it is drawn. A gate scanner needs
// dark modules on a light field with an empty margin around them, so the code
// always sits on pure white with generous padding — whatever theme the app is
// in. Nothing here is themed on purpose: do not swap `bg-white` for a token.
//
// The payload comes from lib/booking-qr and nowhere else. A null payload
// (a booking whose id cannot be encoded) draws the reference without a QR
// rather than a QR for something invented.
//
// Only the QR and the reference under it are shared; the card around it, and
// everything else about the booking, belongs to the screen.

export const QR_SIZE = 200

export function QrTile({
	payload,
	reference,
	hint,
	className,
}: {
	payload: string | null
	reference: BookingReference
	// One line saying what to do with it.
	hint?: ReactNode
	className?: string
}) {
	return (
		<div className={cn('text-center', className)}>
			{payload && (
				<div className='mx-auto w-fit rounded-[16px] bg-white p-4'>
					<QrImage value={payload} size={QR_SIZE} />
				</div>
			)}
			<p className='mt-4 font-mono text-[22px] font-bold tracking-wider text-ink tabular'>
				{reference.value}
			</p>
			{hint && <p className='mt-1 text-[13px] text-ink-2'>{hint}</p>}
		</div>
	)
}
