'use client'

import { X } from 'lucide-react'
import {
	useCallback,
	useEffect,
	useRef,
	type CSSProperties,
	type ReactNode,
} from 'react'

import { cn } from '@/lib/cn'
import {
	clampSheetHeight,
	resolveSnap,
	sheetVelocity,
	type DetentHeights,
	type DragSample,
} from '@/lib/sheet-snap'

import { LiquidGlass } from './liquid-glass'

// Apple Maps-style detents. Heights come from --sheet-peek / -half / -full
// in globals.css.
export type SheetDetent = 'peek' | 'half' | 'full'

const NEXT_DETENT: Record<SheetDetent, SheetDetent> = {
	peek: 'half',
	half: 'full',
	full: 'peek',
}
const DETENT_LABEL: Record<SheetDetent, string> = {
	peek: 'past',
	half: 'o‘rta',
	full: 'to‘liq',
}
const DETENTS: SheetDetent[] = ['peek', 'half', 'full']

// Below this much pointer travel a press is a tap, not a drag.
const TAP_SLOP_PX = 6
// Finger travel before a pull-down inside the scrolled-to-top content turns
// into a sheet drag.
const PULL_START_PX = 8

type BottomSheetProps = {
	title: string
	onClose: () => void
	children: ReactNode
	slideUp?: boolean
	// Translucent LiquidGlass surface instead of solid bg-surface.
	glass?: boolean
	detent?: SheetDetent
	// Called with the detent the sheet should settle on: the next one in the
	// peek → half → full → peek cycle when the grabber is tapped or activated
	// from the keyboard, or the one a drag resolved to. The parent owns `detent`.
	onDetentChange?: (detent: SheetDetent) => void
	interactiveBackdrop?: boolean
	// Detent sheets only. Space left under the sheet in `peek` / `half`, as any
	// CSS length (e.g. 'var(--dock-clearance)') so the floating dock never
	// covers it. `full` covers the whole screen and ignores it.
	bottomOffset?: string
	// Detent sheets only. Rides on the sheet's top edge (map controls) and
	// follows it while it is dragged; hidden once the sheet is `full`.
	floating?: ReactNode
	// Hide the ✕ for a sheet that is the screen's resting state.
	hideClose?: boolean
}

// Generic bottom sheet. Without `detent` it is the modal sheet it always was:
// a sheet over a fading scrim with Escape-to-close and a background scroll
// lock. With `detent` it becomes the draggable map sheet below.
export function BottomSheet(props: BottomSheetProps) {
	return props.detent ? (
		<DetentSheet {...props} detent={props.detent} />
	) : (
		<ModalSheet {...props} />
	)
}

// Sheet mechanics belong to the primitive, not to each feature sheet: Escape
// to close and, for blocking sheets, a background scroll lock.
function useSheetMechanics(onClose: () => void, nonBlocking: boolean) {
	useEffect(() => {
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') onClose()
		}

		const previousOverflow = document.body.style.overflow
		if (!nonBlocking) document.body.style.overflow = 'hidden'
		document.addEventListener('keydown', handleKeyDown)

		return () => {
			document.body.style.overflow = previousOverflow
			document.removeEventListener('keydown', handleKeyDown)
		}
	}, [onClose, nonBlocking])
}

function CloseButton({ onClose }: { onClose: () => void }) {
	return (
		<button
			type='button'
			data-no-drag
			onClick={onClose}
			className='grid size-11 shrink-0 place-items-center rounded-control bg-surface-2 text-ink-2 transition-transform duration-150 active:scale-[0.98]'
			aria-label='Yopish'
		>
			<X className='size-5' />
		</button>
	)
}

function Grabber() {
	return (
		<span
			className='block h-[5px] w-9 rounded-full'
			style={{ background: 'var(--sheet-grabber-color)' }}
		/>
	)
}

function Scrim({ onClose, slideUp }: { onClose: () => void; slideUp: boolean }) {
	return (
		<button
			type='button'
			aria-label='Oynani yopish'
			className={cn('fixed inset-0 z-70 bg-black/25', slideUp && 'animate-scrim-in')}
			onClick={onClose}
		/>
	)
}

// ── Modal sheet (no detent) ─────────────────────────────────────────────

function ModalSheet({
	title,
	onClose,
	children,
	// Sheets always rise over a fading scrim. Keep the prop for the few
	// callers that want to explicitly disable the motion.
	slideUp = true,
	glass = false,
	interactiveBackdrop,
}: BottomSheetProps) {
	const nonBlocking = interactiveBackdrop ?? false
	useSheetMechanics(onClose, nonBlocking)

	const style: CSSProperties = {
		// Top corners only; LiquidGlass otherwise applies one uniform radius.
		borderRadius: 'var(--sheet-radius) var(--sheet-radius) 0 0',
	}
	const className = cn(
		'fixed inset-x-0 bottom-0 z-80 mx-auto flex max-h-(--sheet-full) w-full max-w-md flex-col overflow-hidden shadow-sheet',
		!glass && 'bg-surface border-[0.5px] border-b-0 border-hairline',
		slideUp && 'animate-sheet-up',
	)

	const content = (
		<>
			<div className='mx-auto mt-2 shrink-0'>
				<Grabber />
			</div>
			<div className='flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-3'>
				<h2 className='min-w-0 truncate text-[17px] leading-[1.25] font-semibold tracking-[-0.01em] text-ink'>
					{title}
				</h2>
				<CloseButton onClose={onClose} />
			</div>
			<div className='min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(16px+env(safe-area-inset-bottom))]'>
				{children}
			</div>
		</>
	)

	return (
		<>
			{!nonBlocking && <Scrim onClose={onClose} slideUp={slideUp} />}
			{glass ? (
				<LiquidGlass
					as='section'
					role='dialog'
					aria-label={title}
					radius={24}
					scale={10}
					tint={0.55}
					className={className}
					style={style}
				>
					{content}
				</LiquidGlass>
			) : (
				<section role='dialog' aria-label={title} className={className} style={style}>
					{content}
				</section>
			)}
		</>
	)
}

// ── Detent sheet (draggable map sheet) ──────────────────────────────────
//
// Geometry: the sheet is always `--sheet-full` tall and slid down with
// translateY so only the detent's height shows, and a clip on its wrapper
// cuts everything below the bottom offset. Dragging therefore only writes a
// transform — composited, no layout, no React render per frame — and the
// content never reflows while it follows the finger.
//
// Only the sheet's own box (and the `floating` controls) take pointer
// events; the wrapper around them does not, so the 2GIS map above stays
// pannable and tappable in `peek` / `half`.

type DragState = {
	startY: number
	startPx: number
	heights: DetentHeights
	samples: DragSample[]
	lastPx: number
	moved: boolean
}

function restTransform(detent: SheetDetent) {
	return `translateY(calc(var(--sheet-full) - var(--sheet-${detent})))`
}

function DetentSheet({
	title,
	onClose,
	children,
	glass = false,
	detent,
	onDetentChange,
	interactiveBackdrop,
	bottomOffset = '0px',
	floating,
	hideClose = false,
}: BottomSheetProps & { detent: SheetDetent }) {
	const nonBlocking = interactiveBackdrop ?? (detent === 'peek' || detent === 'half')
	useSheetMechanics(onClose, nonBlocking)

	const moverRef = useRef<HTMLDivElement>(null)
	const scrollRef = useRef<HTMLDivElement>(null)
	const probeRefs = useRef<Partial<Record<SheetDetent, HTMLSpanElement | null>>>({})
	const drag = useRef<DragState | null>(null)
	const grabberPressed = useRef(false)

	// The handlers below are stable (the touch listener is attached once), so
	// they read the latest props through refs.
	const detentRef = useRef(detent)
	const onChangeRef = useRef(onDetentChange)
	useEffect(() => {
		detentRef.current = detent
		onChangeRef.current = onDetentChange
	})

	const begin = useCallback((y: number) => {
		const mover = moverRef.current
		if (!mover) return
		const heights = {} as DetentHeights
		for (const name of DETENTS) {
			heights[name] = probeRefs.current[name]?.offsetHeight ?? 0
		}
		const startPx = heights[detentRef.current]
		drag.current = {
			startY: y,
			startPx,
			heights,
			samples: [{ y, t: performance.now() }],
			lastPx: startPx,
			moved: false,
		}
		// Zero lag while the finger is down.
		mover.style.transition = 'none'
	}, [])

	const move = useCallback((y: number) => {
		const state = drag.current
		const mover = moverRef.current
		if (!state || !mover) return
		state.samples.push({ y, t: performance.now() })
		if (state.samples.length > 8) state.samples.shift()
		if (Math.abs(y - state.startY) > TAP_SLOP_PX) state.moved = true
		const height = clampSheetHeight(state.startPx + (state.startY - y), state.heights)
		state.lastPx = height
		mover.style.transform = `translateY(${state.heights.full - height}px)`
	}, [])

	const end = useCallback(() => {
		const state = drag.current
		const mover = moverRef.current
		drag.current = null
		if (!state || !mover) return null
		const current = detentRef.current
		const next = state.moved
			? resolveSnap({
					current,
					currentPx: state.lastPx,
					velocityPxPerMs: sheetVelocity(state.samples),
					heights: state.heights,
				})
			: current
		// Hand the transform back to the transition: settle on the detent's
		// own rest position (the same string React writes for it).
		mover.style.transition = ''
		mover.style.transform = restTransform(next)
		if (next !== current) onChangeRef.current?.(next)
		return { moved: state.moved }
	}, [])

	// In `full` the content scrolls natively, so a pull-down only becomes a
	// sheet drag while it is scrolled to the very top. Pointer events cannot
	// share a gesture with native touch scrolling, so this one case listens
	// for touches (non-passive, to be allowed to stop the scroll).
	useEffect(() => {
		const scroller = scrollRef.current
		if (detent !== 'full' || !scroller) return

		let startY = 0
		let tracking = false
		let active = false

		const onStart = (event: TouchEvent) => {
			tracking = scroller.scrollTop <= 0
			active = false
			startY = event.touches[0].clientY
		}
		const onMove = (event: TouchEvent) => {
			const y = event.touches[0].clientY
			if (!active) {
				if (!tracking) return
				if (scroller.scrollTop > 0) {
					tracking = false
					return
				}
				if (y - startY <= PULL_START_PX) return
				active = true
				begin(y)
			}
			event.preventDefault()
			move(y)
		}
		const onEnd = () => {
			if (active) end()
			active = false
			tracking = false
		}

		scroller.addEventListener('touchstart', onStart, { passive: true })
		scroller.addEventListener('touchmove', onMove, { passive: false })
		scroller.addEventListener('touchend', onEnd)
		scroller.addEventListener('touchcancel', onEnd)
		return () => {
			scroller.removeEventListener('touchstart', onStart)
			scroller.removeEventListener('touchmove', onMove)
			scroller.removeEventListener('touchend', onEnd)
			scroller.removeEventListener('touchcancel', onEnd)
		}
	}, [detent, begin, move, end])

	const cycle = () => onDetentChange?.(NEXT_DETENT[detent])

	const lifted = bottomOffset !== '0px' && detent !== 'full'
	const radius = 'var(--sheet-radius)'
	const surfaceRadius = lifted ? radius : `${radius} ${radius} 0 0`
	const easing = '.35s var(--ease-ios-sheet)'

	const surfaceStyle: CSSProperties = { borderRadius: surfaceRadius }
	const surfaceClass = cn(
		'pointer-events-auto absolute inset-0 flex flex-col overflow-hidden shadow-sheet',
		!glass && 'bg-surface border-[0.5px] border-hairline',
	)

	const surfaceContent = (
		<>
			<div
				className='shrink-0 cursor-grab touch-none select-none active:cursor-grabbing'
				onPointerDown={event => {
					if (event.pointerType === 'mouse' && event.button !== 0) return
					const target = event.target as HTMLElement
					if (target.closest('[data-no-drag]')) return
					grabberPressed.current = !!target.closest('[data-grabber]')
					event.currentTarget.setPointerCapture(event.pointerId)
					begin(event.clientY)
				}}
				onPointerMove={event => {
					if (drag.current) move(event.clientY)
				}}
				onPointerUp={event => {
					if (event.currentTarget.hasPointerCapture(event.pointerId)) {
						event.currentTarget.releasePointerCapture(event.pointerId)
					}
					const result = end()
					// A press that never travelled is a tap on the grabber.
					if (result && !result.moved && grabberPressed.current) cycle()
				}}
				onPointerCancel={() => {
					end()
				}}
			>
				{onDetentChange ? (
					<button
						type='button'
						data-grabber
						aria-label={`Oyna balandligi: ${DETENT_LABEL[detent]}`}
						// Pointer taps are handled above (the captured pointer never
						// reaches this button's click); this is the keyboard path.
						onClick={event => {
							if (event.detail === 0) cycle()
						}}
						className='hit-44 mx-auto mt-2 block'
					>
						<Grabber />
					</button>
				) : (
					<div className='mx-auto mt-2'>
						<Grabber />
					</div>
				)}
				<div className='flex items-center justify-between gap-3 px-4 pb-3 pt-3'>
					<h2 className='min-w-0 truncate text-[17px] leading-[1.25] font-semibold tracking-[-0.01em] text-ink'>
						{title}
					</h2>
					{!hideClose && <CloseButton onClose={onClose} />}
				</div>
			</div>
			<div
				ref={scrollRef}
				data-no-ptr
				className={cn(
					'min-h-0 flex-1 overscroll-contain px-4',
					detent === 'peek' ? 'overflow-y-hidden' : 'overflow-y-auto',
				)}
				style={{
					// The part of the sheet that is slid out of view would
					// otherwise swallow the last rows; pad the scroller by it.
					paddingBottom:
						detent === 'full'
							? 'calc(16px + env(safe-area-inset-bottom))'
							: `calc(16px + var(--sheet-full) - var(--sheet-${detent}))`,
				}}
			>
				{children}
			</div>
		</>
	)

	return (
		<>
			{!nonBlocking && <Scrim onClose={onClose} slideUp />}
			<div
				data-no-ptr
				className='pointer-events-none fixed inset-x-0 z-80 mx-auto w-full max-w-md'
				style={{
					height: 'var(--sheet-full)',
					bottom: detent === 'full' ? '0px' : bottomOffset,
					// Everything below the bottom offset is the slid-out part.
					clipPath: `inset(0 0 0 0 round 0 0 ${lifted ? radius : '0px'} ${lifted ? radius : '0px'})`,
					transition: `bottom ${easing}, clip-path ${easing}`,
				}}
			>
				{DETENTS.map(name => (
					<span
						key={name}
						aria-hidden='true'
						ref={node => {
							probeRefs.current[name] = node
						}}
						className='invisible absolute left-0 top-0 w-0'
						style={{ height: `var(--sheet-${name})` }}
					/>
				))}
				<div
					ref={moverRef}
					className='pointer-events-none absolute inset-0'
					style={{
						transform: restTransform(detent),
						transition: `transform ${easing}`,
						willChange: 'transform',
					}}
				>
					{floating && (
						<div
							className={cn(
								'pointer-events-auto absolute bottom-full right-4 mb-3 flex flex-col gap-2.5 transition-opacity duration-200',
								detent === 'full' && 'pointer-events-none opacity-0',
							)}
						>
							{floating}
						</div>
					)}
					{glass ? (
						<LiquidGlass
							as='section'
							role='dialog'
							aria-label={title}
							radius={24}
							scale={10}
							tint={0.55}
							className={surfaceClass}
							style={surfaceStyle}
						>
							{surfaceContent}
						</LiquidGlass>
					) : (
						<section
							role='dialog'
							aria-label={title}
							className={surfaceClass}
							style={surfaceStyle}
						>
							{surfaceContent}
						</section>
					)}
				</div>
			</div>
		</>
	)
}
