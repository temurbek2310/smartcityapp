// What the running session screen reads off the clock. Pure, so the
// thresholds are tested rather than discovered on a phone: the screen only
// draws what these name.
//
// Every input is an absolute instant (or a number of milliseconds), so none
// of it depends on the device's timezone — the wall-clock times printed on
// screen go through lib/format, which is pinned to Asia/Tashkent.

export type SessionTone = 'ok' | 'warn' | 'danger'

// Under this much time left the session stops being «all fine» and the
// screen starts pointing at +1 soat.
export const SESSION_WARN_MS = 10 * 60_000

// ok until the last ten minutes, warn inside them, danger once the paid
// window has run out. Exactly ten minutes left is still ok; exactly zero is
// already overtime — the clock has nothing left to count down.
export function sessionTone(remainingMs: number): SessionTone {
	if (remainingMs <= 0) return 'danger'
	if (remainingMs < SESSION_WARN_MS) return 'warn'
	return 'ok'
}

// How far through the paid window the car is, 0–1. Overtime and a clock that
// is behind the entry both clamp rather than draw a bar outside its track.
// An unusable window (end not after start, or a non-finite instant) is 0:
// better an empty bar than an invented one.
export function sessionProgress(
	startMs: number,
	endMs: number,
	nowMs: number,
): number {
	const total = endMs - startMs
	if (!Number.isFinite(total) || !Number.isFinite(nowMs) || total <= 0) return 0
	return Math.min(1, Math.max(0, (nowMs - startMs) / total))
}

// Remaining fraction of the paid window, 0–1 (1 at start, 0 when expired or
// unusable). Used by the Apple Timer-style circular progress ring.
export function sessionProgressRatio(
	startMs: number,
	endMs: number,
	nowMs: number,
): number {
	const total = endMs - startMs
	if (!Number.isFinite(total) || !Number.isFinite(nowMs) || total <= 0) return 0
	return Math.min(1, Math.max(0, (endMs - nowMs) / total))
}

// How long the car was inside, in whole minutes, for the receipt. Null when
// either instant is missing or unreadable, or the exit precedes the entry —
// the receipt then falls back to the booked duration instead of printing a
// negative stay.
export function parkedMinutes(
	enteredAt: string | undefined,
	exitedAt: string | undefined,
): number | null {
	if (!enteredAt || !exitedAt) return null
	const entered = Date.parse(enteredAt)
	const exited = Date.parse(exitedAt)
	if (Number.isNaN(entered) || Number.isNaN(exited) || exited < entered) {
		return null
	}
	return Math.floor((exited - entered) / 60_000)
}

// «2 soat 15 daqiqa», «45 daqiqa», «3 soat». Under a minute reads as
// «1 daqiqadan kam» — a stay is never printed as zero.
export function stayLabel(minutes: number): string {
	const safe = Math.max(0, Math.floor(minutes))
	if (safe < 1) return '1 daqiqadan kam'
	const hours = Math.floor(safe / 60)
	const rest = safe % 60
	const parts: string[] = []
	if (hours > 0) parts.push(`${hours} soat`)
	if (rest > 0) parts.push(`${rest} daqiqa`)
	return parts.join(' ')
}
