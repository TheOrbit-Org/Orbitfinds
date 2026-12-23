import { describe, expect, it } from "vitest";
import {
  getClockAngles,
  getCoordsForTimezone,
  getDayPhase,
  getTimezoneDisplayName,
  mapWmoWeatherCode,
} from "../lib/environment";

describe("local environment timeline & weather helpers", () => {
  it("resolves morning, afternoon, evening, and night phases accurately", () => {
    expect(getDayPhase(new Date(2026, 0, 1, 7, 15))).toBe("morning");
    expect(getDayPhase(new Date(2026, 0, 1, 14, 30))).toBe("afternoon");
    expect(getDayPhase(new Date(2026, 0, 1, 18, 10))).toBe("evening");
    expect(getDayPhase(new Date(2026, 0, 1, 21, 0))).toBe("night");
    expect(getDayPhase(new Date(2026, 0, 1, 3, 45))).toBe("night");
  });

  it("computes real-time analog clock angles cleanly", () => {
    const threeThirty = new Date(2026, 0, 1, 15, 30, 15);
    const angles = getClockAngles(threeThirty);
    expect(angles.secondDeg).toBe(90);
    expect(angles.minuteDeg).toBeCloseTo(181.5, 2);
    expect(angles.hourDeg).toBeCloseTo(105, 2);
  });

  it("maps WMO weather codes and IANA timezone fallbacks cleanly", () => {
    expect(mapWmoWeatherCode(0).condition).toBe("clear");
    expect(mapWmoWeatherCode(2).condition).toBe("cloudy");
    expect(mapWmoWeatherCode(61).condition).toBe("rain");
    expect(mapWmoWeatherCode(73).condition).toBe("snow");
    expect(mapWmoWeatherCode(95).condition).toBe("storm");
    expect(getTimezoneDisplayName("Asia/Kolkata")).toBe("Kolkata");
    expect(getCoordsForTimezone("Asia/Kolkata")).toHaveLength(2);
  });
});
