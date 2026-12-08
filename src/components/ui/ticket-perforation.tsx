import { cn } from '@/lib/cn'

// Apple Wallet-style horizontal pass divider: a dashed hairline spanning
// between two semicircular cutouts that match the page canvas in both Light
// and Dark mode. Intended for `Card variant='bare'` (which clips overflow).
export function TicketPerforation({ className }: { className?: string }) {
	return (
		<div aria-hidden='true' className={cn('relative my-0.5 h-5', className)}>
			<div className='absolute inset-x-3 top-1/2 -translate-y-1/2 border-t border-dashed border-hairline-strong' />
			<span className='absolute -left-2.5 top-1/2 size-5 -translate-y-1/2 rounded-full border-[0.5px] border-hairline bg-canvas' />
			<span className='absolute -right-2.5 top-1/2 size-5 -translate-y-1/2 rounded-full border-[0.5px] border-hairline bg-canvas' />
		</div>
	)
}
