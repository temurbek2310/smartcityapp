"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Reservation,
  SmartCityState,
  UserProfile,
} from "@/lib/types";
import { hydrateUserProfile } from "@/lib/persisted-profile";
import { formatUzbekPlate } from "@/lib/plate";
import { calculateFinalTotal, findOverlappingReservation } from "@/lib/reservation";
import {
  clearAccountStorage,
  clearUserOwnedStorage,
  MAIN_STATE_KEY,
} from "@/lib/account-storage";
import { initialState } from "@/lib/initial-state";
import * as accountExit from "@/lib/account-exit";
import { liveBookingCount } from "@/lib/booking-lifecycle";

// V1 state: a profile and the parking reservations made with it. Queues,
// service bookings, favorites and notifications are archived — see
// docs/FUTURE_FEATURES.md for how to restore them.

const STORAGE_KEY = MAIN_STATE_KEY;

type CreateReservationInput = {
  parkingId: string;
  startAt: string;
  durationHours: number;
  pricePerHour: number;
};

// What a create attempt answers: the booking, or why there is none. A clash
// hands back the booking it clashed with so the screen can link to it.
export type BookingAttempt<T> =
  | { ok: true; created: T }
  | { ok: false; reason: "conflict"; existing: T }
  | { ok: false; reason: "past" };

type AppContextValue = SmartCityState & {
  completeOnboarding: () => void;
  login: (profile: UserProfile) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  // false, and nothing changes, while any booking is still live.
  logout: () => boolean;
  // Same rule as logout: false, and nothing is deleted, while any booking is
  // live. Otherwise a full reset, and throws if storage cannot be cleared.
  deleteAccount: () => boolean;
  // Demo control: a fresh install, unconditionally.
  resetDemo: () => void;
  createReservation: (
    input: CreateReservationInput,
  ) => BookingAttempt<Reservation>;
  cancelReservation: (reservationId: string) => void;
  enterReservation: (reservationId: string) => void;
  extendReservation: (reservationId: string, hours?: number) => void;
  exitReservation: (reservationId: string) => Reservation | undefined;
};

const AppContext = createContext<AppContextValue | null>(null);

function uid(prefix: string) {
  const value = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
  return `${prefix}-${value}`;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SmartCityState>(initialState);

  // What the creating mutation checks duplicates against. Rendered state is
  // one tap behind: two taps can both run before React re-renders, and the
  // second would see a list without the first's booking. Each create appends
  // to this synchronously, and every render re-syncs it from state — which
  // is also how cancellations, completions and the hydrated localStorage blob
  // reach it.
  const reservationsRef = useRef(state.reservations);
  useEffect(() => {
    reservationsRef.current = state.reservations;
  }, [state.reservations]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<Omit<SmartCityState, "hydrated">>;
          setState({
            ...initialState,
            onboardingDone: Boolean(parsed.onboardingDone),
            reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
            // The profile is the one part that needs more than a copy: an
            // older build stored the vehicle under a different key, and the
            // value is still good.
            user: hydrateUserProfile(parsed.user),
            hydrated: true,
          });
        } else {
          setState((current) => ({ ...current, hydrated: true }));
        }
      } catch {
        setState((current) => ({ ...current, hydrated: true }));
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    const persisted: Omit<SmartCityState, "hydrated"> = {
      onboardingDone: state.onboardingDone,
      user: state.user,
      reservations: state.reservations,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Keep the current session usable when browser storage is unavailable.
    }
  }, [state]);

  const completeOnboarding = useCallback(() => {
    setState((current) => ({ ...current, onboardingDone: true }));
  }, []);

  const login = useCallback((profile: UserProfile) => {
    setState((current) => ({
      ...current,
      onboardingDone: true,
      user: { joinedAt: new Date().toISOString(), ...profile },
    }));
  }, []);

  // Partial edits from the profile screen — name, plate — without the caller
  // having to rebuild the whole profile.
  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((current) =>
      current.user ? { ...current, user: { ...current.user, ...patch } } : current,
    );
  }, []);

  // Signs out and clears everything this person did on the device, unless
  // a booking is still live — then it refuses and changes nothing. The ref is
  // checked rather than rendered state so a booking made in the same tick
  // still counts.
  const hasLiveBooking = useCallback(
    () => liveBookingCount({ reservations: reservationsRef.current }) > 0,
    [],
  );

  const logout = useCallback(() => {
    if (hasLiveBooking()) return false;
    try {
      clearUserOwnedStorage(localStorage);
    } catch {
      // Storage unavailable: nothing was persisted there to leak either.
    }
    setState((current) => {
      const exit = accountExit.logOut(current);
      return exit.ok ? exit.state : current;
    });
    return true;
  }, [hasLiveBooking]);

  // resetDemo()'s storage clearing and state, behind logout's live-booking
  // guard. Checked before anything is removed from storage.
  const deleteAccount = useCallback(() => {
    if (hasLiveBooking()) return false;
    clearAccountStorage(localStorage);
    setState((current) => {
      const exit = accountExit.deleteAccount(current);
      return exit.ok ? exit.state : current;
    });
    return true;
  }, [hasLiveBooking]);

  const resetDemo = useCallback(() => {
    clearAccountStorage(localStorage);
    // initialState is already empty of activity, so there is nothing left to
    // blank out by hand here.
    setState({ ...initialState, hydrated: true });
  }, []);

  const createReservation = useCallback(
    (input: CreateReservationInput): BookingAttempt<Reservation> => {
      if (!state.user) throw new Error("User must be logged in");
      const start = new Date(input.startAt);
      const end = new Date(start.getTime() + input.durationHours * 3_600_000);
      // One car, one space at a time across every lot — enforced here, so no
      // caller can store a clash the sheet would have refused.
      const clash = findOverlappingReservation(reservationsRef.current, {
        startAt: start,
        endAt: end,
      });
      if (clash) return { ok: false, reason: "conflict", existing: clash };
      const reservation: Reservation = {
        id: uid("booking"),
        parkingId: input.parkingId,
        userPhone: state.user.phone,
        // Copied through the formatter rather than raw. A profile hydrated
        // from a blob this build did not write can have no plate. It is left
        // off entirely rather than stored as an empty string, so "no plate"
        // has one shape.
        vehiclePlate: formatUzbekPlate(state.user.vehiclePlate) || undefined,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        durationHours: input.durationHours,
        pricePerHour: input.pricePerHour,
        estimatedTotal: input.durationHours * input.pricePerHour,
        status: "reserved",
        createdAt: new Date().toISOString(),
      };
      reservationsRef.current = [reservation, ...reservationsRef.current];
      setState((current) => ({
        ...current,
        reservations: [reservation, ...current.reservations],
      }));
      return { ok: true, created: reservation };
    },
    [state.user],
  );

  // Only a booking the driver has not entered yet can be cancelled. Once the
  // car is inside, the session is ended by exiting — exitReservation() meters
  // and closes it.
  const cancelReservation = useCallback((reservationId: string) => {
    setState((current) => {
      const target = current.reservations.find(
        (reservation) => reservation.id === reservationId,
      );
      if (target?.status !== "reserved") return current;

      return {
        ...current,
        reservations: current.reservations.map((reservation) =>
          reservation.id === reservationId
            ? { ...reservation, status: "cancelled" as const }
            : reservation,
        ),
      };
    });
  }, []);

  const enterReservation = useCallback((reservationId: string) => {
    const enteredAt = new Date();
    setState((current) => ({
      ...current,
      reservations: current.reservations.map((reservation) => {
        if (reservation.id !== reservationId || reservation.status !== "reserved") return reservation;
        // The paid window runs from the moment the car is actually inside.
        // Arriving late must not eat into it, and arriving early must not
        // stretch it to the booked end — calculateFinalTotal() meters from
        // enteredAt, so the two agree.
        return {
          ...reservation,
          status: "active" as const,
          enteredAt: enteredAt.toISOString(),
          endAt: new Date(
            enteredAt.getTime() + reservation.durationHours * 3_600_000,
          ).toISOString(),
        };
      }),
    }));
  }, []);

  const extendReservation = useCallback((reservationId: string, hours = 1) => {
    setState((current) => ({
      ...current,
      reservations: current.reservations.map((reservation) =>
        reservation.id === reservationId && reservation.status === "active"
          ? {
              ...reservation,
              endAt: new Date(new Date(reservation.endAt).getTime() + hours * 3_600_000).toISOString(),
              durationHours: reservation.durationHours + hours,
              estimatedTotal: reservation.estimatedTotal + hours * reservation.pricePerHour,
            }
          : reservation,
      ),
    }));
  }, []);

  const exitReservation = useCallback((reservationId: string) => {
    let completed: Reservation | undefined;
    const exitedAt = new Date();
    setState((current) => {
      const reservations = current.reservations.map((reservation) => {
        if (reservation.id !== reservationId || reservation.status !== "active") return reservation;
        completed = {
          ...reservation,
          status: "completed" as const,
          exitedAt: exitedAt.toISOString(),
          finalTotal: calculateFinalTotal(reservation, exitedAt),
        };
        return completed;
      });
      return { ...current, reservations };
    });
    return completed;
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      completeOnboarding,
      login,
      updateProfile,
      logout,
      deleteAccount,
      resetDemo,
      createReservation,
      cancelReservation,
      enterReservation,
      extendReservation,
      exitReservation,
    }),
    [
      state,
      completeOnboarding,
      login,
      updateProfile,
      logout,
      deleteAccount,
      resetDemo,
      createReservation,
      cancelReservation,
      enterReservation,
      extendReservation,
      exitReservation,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
