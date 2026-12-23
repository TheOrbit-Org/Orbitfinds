export type DayPhase = "morning" | "afternoon" | "evening" | "night";

export type WeatherCondition = "clear" | "cloudy" | "rain" | "storm" | "snow" | "fog";

export interface LocalWeather {
  condition: WeatherCondition;
  temperatureC: number | null;
  windKmh: number;
  label: string;
  source: "gps" | "timezone" | "fallback";
}

export interface ClockAngles {
  hourDeg: number;
  minuteDeg: number;
  secondDeg: number;
}

const TIMEZONE_COORDS: Record<string, [number, number]> = {
  "Asia/Kolkata": [17.385, 78.4867],
  "Asia/Calcutta": [17.385, 78.4867],
  "Asia/Tokyo": [35.6762, 139.6503],
  "Asia/Seoul": [37.5665, 126.978],
  "Asia/Singapore": [1.3521, 103.8198],
  "Asia/Shanghai": [31.2304, 121.4737],
  "Asia/Hong_Kong": [22.3193, 114.1694],
  "Asia/Dubai": [25.2048, 55.2708],
  "Asia/Bangkok": [13.7563, 100.5018],
  "Asia/Jakarta": [-6.2088, 106.8456],
  "Asia/Manila": [14.5995, 120.9842],
  "Asia/Karachi": [24.8607, 67.0011],
  "Asia/Dhaka": [23.8103, 90.4125],
  "Asia/Riyadh": [24.7136, 46.6753],
  "Asia/Jerusalem": [31.7683, 35.2137],
  "Asia/Taipei": [25.033, 121.5654],
  "Europe/London": [51.5072, -0.1276],
  "Europe/Paris": [48.8566, 2.3522],
  "Europe/Berlin": [52.52, 13.405],
  "Europe/Madrid": [40.4168, -3.7038],
  "Europe/Rome": [41.9028, 12.4964],
  "Europe/Amsterdam": [52.3676, 4.9041],
  "Europe/Zurich": [47.3769, 8.5417],
  "Europe/Stockholm": [59.3293, 18.0686],
  "Europe/Warsaw": [52.2297, 21.0122],
  "Europe/Moscow": [55.7558, 37.6173],
  "Europe/Istanbul": [41.0082, 28.9784],
  "America/New_York": [40.7128, -74.006],
  "America/Chicago": [41.8781, -87.6298],
  "America/Denver": [39.7392, -104.9903],
  "America/Los_Angeles": [34.0522, -118.2437],
  "America/Toronto": [43.6532, -79.3832],
  "America/Vancouver": [49.2827, -123.1207],
  "America/Mexico_City": [19.4326, -99.1332],
  "America/Sao_Paulo": [-23.5505, -46.6333],
  "America/Argentina/Buenos_Aires": [-34.6037, -58.3816],
  "America/Bogota": [4.711, -74.0721],
  "Africa/Cairo": [30.0444, 31.2357],
  "Africa/Johannesburg": [-26.2041, 28.0473],
  "Africa/Lagos": [6.5244, 3.3792],
  "Africa/Nairobi": [-1.2921, 36.8219],
  "Australia/Sydney": [-33.8688, 151.2093],
  "Australia/Melbourne": [-37.8136, 144.9631],
  "Pacific/Auckland": [-36.8509, 174.7645],
};

export function getDayPhase(date: Date): DayPhase {
  const mins = date.getHours() * 60 + date.getMinutes();
  if (mins >= 330 && mins < 720) return "morning"; // 05:30 - 11:59
  if (mins >= 720 && mins < 1020) return "afternoon"; // 12:00 - 16:59
  if (mins >= 1020 && mins < 1185) return "evening"; // 17:00 - 19:44
  return "night"; // 19:45 - 05:29
}

export function getClockAngles(date: Date): ClockAngles {
  const seconds = date.getSeconds();
  const minutes = date.getMinutes();
  const hours = date.getHours() % 12;
  return {
    secondDeg: seconds * 6,
    minuteDeg: minutes * 6 + seconds * 0.1,
    hourDeg: hours * 30 + minutes * 0.5,
  };
}

export function getTimezoneDisplayName(timeZone: string): string {
  const parts = timeZone.split("/");
  const city = parts[parts.length - 1] ?? timeZone;
  return city.replace(/_/g, " ");
}

export function getCoordsForTimezone(timeZone: string): [number, number] {
  if (TIMEZONE_COORDS[timeZone]) return TIMEZONE_COORDS[timeZone];
  if (timeZone.startsWith("America/")) return [40.7128, -74.006];
  if (timeZone.startsWith("Europe/")) return [48.8566, 2.3522];
  if (timeZone.startsWith("Asia/")) return [22.3193, 114.1694];
  if (timeZone.startsWith("Australia/")) return [-33.8688, 151.2093];
  if (timeZone.startsWith("Africa/")) return [-1.2921, 36.8219];
  return [51.5072, -0.1276];
}

export function mapWmoWeatherCode(code: number): { condition: WeatherCondition; label: string } {
  if (code === 0 || code === 1) return { condition: "clear", label: code === 0 ? "Clear Sky" : "Mostly Clear" };
  if (code === 2 || code === 3) return { condition: "cloudy", label: code === 2 ? "Partly Cloudy" : "Overcast" };
  if (code === 45 || code === 48) return { condition: "fog", label: "Foggy" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: "rain", label: code >= 63 ? "Rainy" : "Light Rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { condition: "snow", label: "Snow" };
  }
  if (code >= 95) return { condition: "storm", label: "Thunderstorm" };
  return { condition: "clear", label: "Clear" };
}

interface WeatherCacheEntry {
  key: string;
  ts: number;
  weather: LocalWeather;
}

const WEATHER_CACHE_KEY = "orbit_finds_weather_v1";
const WEATHER_TTL_MS = 15 * 60 * 1000;

export async function fetchOpenMeteoWeather(
  lat: number,
  lon: number,
  source: "gps" | "timezone",
  signal?: AbortSignal,
): Promise<LocalWeather> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}:${source}`;
  try {
    const raw = window.sessionStorage.getItem(WEATHER_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WeatherCacheEntry;
      if (parsed.key === key && Date.now() - parsed.ts < WEATHER_TTL_MS) {
        return parsed.weather;
      }
    }
  } catch {}

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("current", "temperature_2m,weather_code,wind_speed_10m");
  url.searchParams.set("timezone", "auto");

  const res = await fetch(url.toString(), { signal });
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`);

  const data = (await res.json()) as {
    current?: { temperature_2m?: number; weather_code?: number; wind_speed_10m?: number };
  };
  const code = typeof data.current?.weather_code === "number" ? data.current.weather_code : 0;
  const mapped = mapWmoWeatherCode(code);
  const weather: LocalWeather = {
    condition: mapped.condition,
    label: mapped.label,
    temperatureC: typeof data.current?.temperature_2m === "number" ? Math.round(data.current.temperature_2m) : null,
    windKmh: typeof data.current?.wind_speed_10m === "number" ? data.current.wind_speed_10m : 8,
    source,
  };

  try {
    const entry: WeatherCacheEntry = { key, ts: Date.now(), weather };
    window.sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(entry));
  } catch {}

  return weather;
}
