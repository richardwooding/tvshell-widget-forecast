// WMO weather interpretation codes, as used by Open-Meteo's weather_code.
// https://open-meteo.com/en/docs (see "WMO Weather interpretation codes")

export type IconKind =
  | "sun"
  | "moon"
  | "cloud"
  | "partly-day"
  | "partly-night"
  | "rain"
  | "drizzle"
  | "snow"
  | "thunder"
  | "fog";

export interface Condition {
  icon: IconKind;
  label: string;
}

const TABLE: Record<number, [IconKind, string]> = {
  0: ["sun", "Clear"],
  1: ["sun", "Mainly clear"],
  2: ["partly-day", "Partly cloudy"],
  3: ["cloud", "Overcast"],
  45: ["fog", "Fog"],
  48: ["fog", "Freezing fog"],
  51: ["drizzle", "Light drizzle"],
  53: ["drizzle", "Drizzle"],
  55: ["drizzle", "Heavy drizzle"],
  56: ["drizzle", "Freezing drizzle"],
  57: ["drizzle", "Freezing drizzle"],
  61: ["rain", "Light rain"],
  63: ["rain", "Rain"],
  65: ["rain", "Heavy rain"],
  66: ["rain", "Freezing rain"],
  67: ["rain", "Freezing rain"],
  71: ["snow", "Light snow"],
  73: ["snow", "Snow"],
  75: ["snow", "Heavy snow"],
  77: ["snow", "Snow grains"],
  80: ["rain", "Showers"],
  81: ["rain", "Showers"],
  82: ["rain", "Heavy showers"],
  85: ["snow", "Snow showers"],
  86: ["snow", "Snow showers"],
  95: ["thunder", "Thunderstorm"],
  96: ["thunder", "Thunder and hail"],
  99: ["thunder", "Thunder and hail"],
};

/** Map a WMO code to an icon and a short label. Night swaps sun for moon. */
export function condition(code: number, isDay = true): Condition {
  const hit = TABLE[code];
  if (!hit) return { icon: "cloud", label: "Unknown" };
  let [icon, label] = hit;
  if (!isDay) {
    if (icon === "sun") icon = "moon";
    else if (icon === "partly-day") icon = "partly-night";
  }
  return { icon, label };
}
