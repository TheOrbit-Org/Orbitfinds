"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  type ClockAngles,
  type DayPhase,
  type LocalWeather,
  fetchOpenMeteoWeather,
  getClockAngles,
  getCoordsForTimezone,
  getDayPhase,
  getTimezoneDisplayName,
} from "@/lib/environment";

export interface LocalEnvironmentState {
  mounted: boolean;
  dayPhase: DayPhase;
  clockAngles: ClockAngles;
  formattedTime: string;
  timeZoneCity: string;
  weather: LocalWeather;
  gpsPending: boolean;
  requestExactLocation: () => void;
}

const DEFAULT_ANGLES: ClockAngles = {
  hourDeg: 305,
  minuteDeg: 60,
  secondDeg: 0,
};

const DEFAULT_WEATHER: LocalWeather = {
  condition: "clear",
  temperatureC: null,
  windKmh: 8,
  label: "Clear",
  source: "fallback",
};

export function useLocalEnvironment(): LocalEnvironmentState {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [timeZone, setTimeZone] = useState("UTC");
  const [weather, setWeather] = useState<LocalWeather>(DEFAULT_WEATHER);
  const [gpsPending, setGpsPending] = useState(false);

  const loadWeatherCoords = useCallback(async (lat: number, lon: number, source: "gps" | "timezone", signal?: AbortSignal) => {
    try {
      const next = await fetchOpenMeteoWeather(lat, lon, source, signal);
      setWeather(next);
    } catch {
      // Keep clean default weather if offline or blocked
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const current = new Date();
    setNow(current);

    let resolvedTz = "UTC";
    try {
      resolvedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      setTimeZone(resolvedTz);
    } catch {}

    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    const controller = new AbortController();
    const [tzLat, tzLon] = getCoordsForTimezone(resolvedTz);
    loadWeatherCoords(tzLat, tzLon, "timezone", controller.signal);

    // Upgrade silently to exact device GPS ONLY when permission was already granted
    if (typeof navigator !== "undefined" && navigator.permissions && navigator.geolocation) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((perm) => {
          if (perm.state === "granted") {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                loadWeatherCoords(pos.coords.latitude, pos.coords.longitude, "gps", controller.signal);
              },
              () => {},
              { maximumAge: 600_000, timeout: 5000 },
            );
          }
        })
        .catch(() => {});
    }

    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [loadWeatherCoords]);

  const requestExactLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    setGpsPending(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await loadWeatherCoords(pos.coords.latitude, pos.coords.longitude, "gps");
        setGpsPending(false);
      },
      () => {
        setGpsPending(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  }, [loadWeatherCoords]);

  return useMemo(() => {
    const dayPhase: DayPhase = now ? getDayPhase(now) : "afternoon";
    const clockAngles = now ? getClockAngles(now) : DEFAULT_ANGLES;
    const formattedTime = now
      ? new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(now)
      : "--:--";
    const timeZoneCity = getTimezoneDisplayName(timeZone);
    return {
      mounted,
      dayPhase,
      clockAngles,
      formattedTime,
      timeZoneCity,
      weather,
      gpsPending,
      requestExactLocation,
    };
  }, [mounted, now, timeZone, weather, gpsPending, requestExactLocation]);
}
