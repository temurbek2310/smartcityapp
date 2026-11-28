import { cn } from '@/lib/cn'
import { displayUzbekPlate, type PlateInput } from '@/lib/plate'

// A vehicle plate as a plate: the same badge on the pass, the session and the
// receipt. A booking made without a plate shows «—» (displayUzbekPlate's
// rule), never a blank that reads as a layout bug.
export function PlateBadge({
	plate,
	className,
}: {
	plate: PlateInput
	className?: string
}) {
	return (
		<span
			className={cn(
				'inline-block rounded-md border-[1.5px] border-ink px-2.5 py-1 font-mono text-[15px] font-bold uppercase tracking-wider text-ink tabular',
				className,
			)}
		>
			{displayUzbekPlate(plate)}
		</span>
	)
}
