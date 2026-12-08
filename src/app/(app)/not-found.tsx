import { MapPinOff } from 'lucide-react'

import { EmptyState } from '@/components/ui/empty-state'

// Reached by notFound() from the dynamic screens when an id names nothing —
// a parking, reservation or receipt that does not exist.
export default function AppNotFound() {
	return (
		<div className='flex min-h-[65dvh] flex-col items-center justify-center'>
			<EmptyState
				icon={MapPinOff}
				title='Sahifa topilmadi'
				text='Bu sahifa mavjud emas yoki o‘chirilgan bo‘lishi mumkin.'
				href='/map'
				action='Xaritaga qaytish'
			/>
		</div>
	)
}
