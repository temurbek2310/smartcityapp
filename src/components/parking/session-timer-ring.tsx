'use client'

import { StatusPill } from '@/components/ui/chip'
import { cn } from '@/lib/cn'
import { formatDuration, formatTime } from '@/lib/format'
import type { SessionTone } from '@/lib/session-timer'

const SIZE = 220
const STROKE = 8
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const STROKE_COLOR: Record<SessionTone, string> = {
	ok: 'var(--status-available)',
	warn: 'var(--status-limited)',
	danger: 'var(--status-full)',
}

const DOT_COLOR: Record<SessionTone, string> = {
	ok: 'bg-ok',
	warn: 'bg-warn',
	danger: 'bg-danger',
}

const TEXT_COLOR: Record<SessionTone, string> = {
	ok: 'text-ink',
	warn: 'text-warn',
	danger: 'text-danger',
}

export function SessionTimerRing({
	remainingMs,
	ratio,
	tone,
	endMs,
}: {
	remainingMs: number | null
	ratio: number
	tone: SessionTone
	endMs: number
}) {
	const overtime = tone === 'danger'
	const clamped = Math.min(1, Math.max(0, ratio))
	// In overtime (ratio === 0), draw a full red ring so no stray round-cap dot appears at 12 o'clock.
	const displayRatio = overtime ? 1 : clamped
	const dashOffset = CIRCUMFERENCE * (1 - displayRatio)

	const statusLabel = overtime
		? 'Vaqt tugadi'
		: tone === 'warn'
			? '10 daq dan kam'
			: 'Faol'

	return (
		<div className='relative mx-auto flex size-[220px] items-center justify-center'>
			<svg
				width={SIZE}
				height={SIZE}
				viewBox={`0 0 ${SIZE} ${SIZE}`}
				aria-hidden='true'
				className='-rotate-90'
			>
				<circle
					cx={SIZE / 2}
					cy={SIZE / 2}
					r={RADIUS}
					fill='none'
					stroke='var(--border-hairline)'
					strokeWidth={STROKE}
				/>
				{(displayRatio > 0 || overtime) && (
					<circle
						cx={SIZE / 2}
						cy={SIZE / 2}
						r={RADIUS}
						fill='none'
						stroke={STROKE_COLOR[tone]}
						strokeWidth={STROKE}
						strokeLinecap='round'
						strokeDasharray={CIRCUMFERENCE}
						strokeDashoffset={dashOffset}
						className='transition-[stroke-dashoffset,stroke] duration-500 ease-out motion-reduce:transition-none'
					/>
				)}
			</svg>

			<div className='absolute inset-4 flex flex-col items-center justify-center text-center'>
				<StatusPill tone={tone}>
					<span
						className={cn(
							'size-1.5 rounded-full',
							DOT_COLOR[tone],
							!overtime && 'animate-pulse',
						)}
					/>
					{statusLabel}
				</StatusPill>

				<p
					role='timer'
					className={cn(
						'mt-2.5 text-[36px] font-bold leading-none tracking-tight tabular transition-colors duration-500',
						remainingMs === null ? 'text-ink-3' : TEXT_COLOR[tone],
					)}
				>
					{remainingMs === null ? '––:––:––' : formatDuration(Math.abs(remainingMs))}
				</p>

				<p className='mt-2 text-[13px] text-ink-2 tabular'>
					{`${formatTime(endMs)} gacha`}
				</p>
			</div>
		</div>
	)
}
