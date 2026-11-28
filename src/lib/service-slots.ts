import { formatDayMonth } from "@/lib/format";
import {
  addTashkentDays,
  type DateLike,
  tashkentDayKey,
  tashkentWallClockInstant,
} from "@/lib/tashkent-time";

// The day rail the parking booking sheet is built on. (Table / cinema / clinic
// slot grids and queue slot times are archived — see docs/FUTURE_FEATURES.md.)
//
// All of the arithmetic here is Tashkent wall-clock, through the shared
// helpers in tashkent-time — the module stays pure, which is what makes the
// rules testable instead of only clickable.

// Today plus six. Further out than a date rail stays usable on a phone.
export const BOOKING_DAY_COUNT = 7;

// The instant a HH:mm on a Tashkent calendar day refers to.
export const slotInstant = tashkentWallClockInstant;

export const addDays = addTashkentDays;

// «1 soat», «1,5 soat», «2 soat» — Uzbek writes the decimal with a comma.
export function durationLabel(minutes: number) {
  const hours = minutes / 60;
  return `${String(Number(hours.toFixed(1))).replace(".", ",")} soat`;
}

export type BookingDay = {
  key: string;
  label: string;
};

// The days the sheet offers, starting with the one the customer is standing
// in. The first two read as words because that is how anyone booking thinks
// about them; after that a date says more than «3 kundan keyin».
export function bookingDays(
  now: DateLike = new Date(),
  count = BOOKING_DAY_COUNT,
): BookingDay[] {
  const today = tashkentDayKey(now);
  return Array.from({ length: Math.max(1, count) }, (_, index) => {
    const key = index === 0 ? today : addDays(today, index);
    return {
      key,
      label:
        index === 0
          ? "Bugun"
          : index === 1
            ? "Ertaga"
            : formatDayMonth(slotInstant(key, "12:00")),
    };
  });
}
