"use client";

import { useCallback, useState } from "react";
import { isInsideUzbekistan, TASHKENT_CENTER, type Coordinate } from "@/lib/geo";

export function useUserLocation() {
  const [location, setLocation] = useState<Coordinate>(TASHKENT_CENTER);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "fallback">("idle");

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setLocation(TASHKENT_CENTER);
      setStatus("fallback");
      return;
    }
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = { lat: position.coords.latitude, lng: position.coords.longitude };
        if (isInsideUzbekistan(next)) {
          setLocation(next);
          setStatus("ready");
        } else {
          setLocation(TASHKENT_CENTER);
          setStatus("fallback");
        }
      },
      () => {
        setLocation(TASHKENT_CENTER);
        setStatus("fallback");
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60_000 },
    );
  }, []);

  return { location, status, locate };
}
