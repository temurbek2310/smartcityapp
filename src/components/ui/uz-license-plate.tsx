import { cn } from '@/lib/cn'
import type { PlateInput } from '@/lib/plate'
import { parseUzPlate } from '@/lib/uz-plate'

export function UzLicensePlate({
	plate,
	size = 'sm',
	className,
}: {
	plate: PlateInput
	size?: 'sm' | 'md'
	className?: string
}) {
	const parsed = parseUzPlate(plate)
	if (!parsed) {
		return (
			<span
				className={cn(
					'inline-flex items-center rounded-chip bg-surface-2 px-2.5 text-ink-3',
					size === 'md' ? 'h-[34px] text-[13px]' : 'h-[26px] text-[12px]',
					className,
				)}
			>
				Raqam kiritilmagan
			</span>
		)
	}

	const sm = size === 'sm'
	return (
		<span
			className={cn(
				'inline-flex select-none items-stretch overflow-hidden rounded-[6px] border border-[#111113]/25 bg-white text-[#111113] shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:border-white/20',
				sm ? 'h-[26px]' : 'h-[34px]',
				className,
			)}
		>
			{parsed.region && (
				<span
					className={cn(
						'flex items-center justify-center border-r border-[#111113]/20 font-mono font-bold tabular',
						sm ? 'px-1.5 text-[12px]' : 'px-2 text-[15px]',
					)}
				>
					{parsed.region}
				</span>
			)}

			{parsed.body && (
				<span
					className={cn(
						'flex items-center font-mono font-bold uppercase tracking-[0.06em] tabular',
						sm ? 'px-2 text-[12.5px]' : 'px-2.5 text-[16px]',
					)}
				>
					{parsed.body}
				</span>
			)}

			<span
				aria-hidden='true'
				className={cn(
					'flex flex-col items-center justify-center border-l border-[#111113]/15',
					sm ? 'w-[18px] gap-[1.5px] px-0.5' : 'w-[22px] gap-[2px] px-1',
				)}
			>
				<span className='flex w-full flex-col overflow-hidden rounded-[1px] border border-[#111113]/15'>
					<span className={cn('w-full bg-[#0099B5]', sm ? 'h-[2px]' : 'h-[2.5px]')} />
					<span className={cn('w-full bg-white', sm ? 'h-[2px]' : 'h-[2.5px]')} />
					<span className={cn('w-full bg-[#1EB53A]', sm ? 'h-[2px]' : 'h-[2.5px]')} />
				</span>
				<span
					className={cn(
						'font-sans font-bold leading-none tracking-wider text-[#007AFF]',
						sm ? 'text-[7px]' : 'text-[8px]',
					)}
				>
					UZ
				</span>
			</span>
		</span>
	)
}
