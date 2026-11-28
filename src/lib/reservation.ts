import { isReservationLive } from "@/lib/booking-lifecycle";
import type { Reservation, ReservationStatus } from "@/lib/types";

// --- Where a booking lives right now ------------------------------------
// One screen per stage of a booking, so every entry point (the card in Bron,
// the map banner, a conflict link, a deep link someone kept) sends a booking
// straight to the screen that describes it:
//
//   reserved, cancelled -> /reservation/[id]  the gate pass (or its notice)
//   active              -> /session/[id]      the running timer and the exit
//   completed           -> /receipt/[id]      the paid-up record
//
// A screen opened for a booking at another stage hands over with
// screenRedirectHref() rather than describing a stage it cannot.
export type ReservationRef = Pick<Reservation, "id" | "status">;

export type ReservationScreen = "reservation" | "session" | "receipt";

export function reservationHref(reservation: ReservationRef) {
  const screens: Record<ReservationStatus, string> = {
    // Waiting to be used: the gate pass, «Kirish», cancel.
    reserved: `/reservation/${reservation.id}`,
    // Inside: the running timer, +1 soat and the way out.
    active: `/session/${reservation.id}`,
    // Paid and gone.
    completed: `/receipt/${reservation.id}`,
    // Read-only notice, still on the booking's own page.
    cancelled: `/reservation/${reservation.id}`,
  };
  return screens[reservation.status];
}

const SCREEN_PREFIX: Record<ReservationScreen, string> = {
  reservation: "/reservation/",
  session: "/session/",
  receipt: "/receipt/",
};

// Where `screen` has to hand over to, or null while it is the right screen
// for this booking. Derived from reservationHref, so a card and a deep link
// can never disagree about where a booking lives.
export function screenRedirectHref(
  reservation: ReservationRef,
  screen: ReservationScreen,
) {
  const href = reservationHref(reservation);
  return href === `${SCREEN_PREFIX[screen]}${reservation.id}` ? null : href;
}

// What /reservation/[id] hands over to: an entered booking to its session, a
// finished one to its receipt.
export function supersededReservationHref(reservation: ReservationRef) {
  return screenRedirectHref(reservation, "reservation");
}

export function reservationRemainingMs(reservation: Reservation) {
  return new Date(reservation.endAt).getTime() - Date.now();
}

export function calculateFinalTotal(reservation: Reservation, exitedAt: Date) {
  const started = new Date(reservation.enteredAt ?? reservation.startAt).getTime();
  const elapsedHours = Math.max(1, Math.ceil((exitedAt.getTime() - started) / 3_600_000));
  return elapsedHours * reservation.pricePerHour;
}

// --- Double-booking -----------------------------------------------------
// One driver, one car: holding two parking spaces for the same hour is
// always a mistake, whichever lot, level or bay each one names. The old
// guard compared parking + level + bay and ignored time entirely, which
// blocked a legitimate later booking of the same bay while waving through
// two spaces booked for the same afternoon in different lots.

// A booking the customer still holds. Completed and cancelled ones are
// history and never stand in the way of a new booking. Which statuses are
// live is booking-lifecycle's rule; this only takes the whole record.
export function isLiveReservation(reservation: Reservation) {
  return isReservationLive(reservation.status);
}

// The booking the customer already holds for one exact car park, if any.
// Matched on the stable parking id and on nothing else — not a name, not an
// address, not whichever lot happens to be nearest — so a booking at one lot
// can never suppress the «Bron qilish» on another. Lives here so there is
// one definition of "already booked", next to the one definition of "live".
export function findLiveReservationForParking(
  reservations: readonly Reservation[],
  parkingId: string | null | undefined,
) {
  if (!parkingId) return undefined;
  return reservations.find(
    (reservation) =>
      reservation.parkingId === parkingId && isLiveReservation(reservation),
  );
}

function msOf(value: string | number | Date) {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

// Half-open intervals: a booking occupies [start, end), so one ending at
// 12:00 and the next starting at 12:00 do not overlap. Anything else that
// shares a moment does.
export function intervalsOverlap(
  aStart: string | number | Date,
  aEnd: string | number | Date,
  bStart: string | number | Date,
  bEnd: string | number | Date,
) {
  const starts = [msOf(aStart), msOf(bStart)];
  const ends = [msOf(aEnd), msOf(bEnd)];
  // An unparsable or inverted window cannot be reasoned about; treating it
  // as a clash would block booking outright, so it is ignored instead.
  if ([...starts, ...ends].some(Number.isNaN)) return false;
  if (starts[0] >= ends[0] || starts[1] >= ends[1]) return false;
  return starts[0] < ends[1] && starts[1] < ends[0];
}

// The live booking the customer already holds across this window, if any.
// The first match is enough — the message names one conflict, not a list.
export function findOverlappingReservation(
  reservations: readonly Reservation[],
  window: { startAt: string | number | Date; endAt: string | number | Date },
  options: { ignoreId?: string } = {},
) {
  return reservations.find(
    (reservation) =>
      reservation.id !== options.ignoreId &&
      isLiveReservation(reservation) &&
      intervalsOverlap(
        reservation.startAt,
        reservation.endAt,
        window.startAt,
        window.endAt,
      ),
  );
}
