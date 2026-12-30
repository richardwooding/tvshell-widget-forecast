// Open-Meteo geocoding and forecast, through ctx.fetch.

export type Fetch = (url: string) => Promise<Response>;

export interface Settings {
  place: string;
  latitude?: number;
  longitude?: number;
  days: number;
  units: "celsius" | "fahrenheit";
}

export interface Location {
  name: string;
  latitude: number;
  longitude: number;
}

export interface Day {
  date: string; // YYYY-MM-DD in the location's time zone
  code: number;
  high: number;
  low: number;
  rain: number | null; // max precipitation probability, %
}

export interface Forecast {
  place: string;
  current: { temperature: number; code: number; isDay: boolean };
  today: Day;
  days: Day[]; // after today
}

/** The user typed a place that geocoding doesn't know. */
export class PlaceNotFound extends Error {
  constructor(public place: string) {
    super(`Couldn't find ${place}`);
  }
}

const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v)
    ? v
    : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))
      ? Number(v)
      : undefined;

/** Apply defaults and bounds to raw ctx.settings. */
export function readSettings(raw: Readonly<Record<string, unknown>>): Settings {
  const place = typeof raw.place === "string" ? raw.place.trim() : "Cape Town";
  const lat = num(raw.latitude);
  const lon = num(raw.longitude);
  const days = Math.round(num(raw.days) ?? 5);
  return {
    place,
    latitude: lat !== undefined && lat >= -90 && lat <= 90 ? lat : undefined,
    longitude: lon !== undefined && lon >= -180 && lon <= 180 ? lon : undefined,
    days: Math.min(7, Math.max(3, days)),
    units: raw.units === "fahrenheit" ? "fahrenheit" : "celsius",
  };
}

async function getJSON(fetch: Fetch, url: string): Promise<any> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export class OpenMeteo {
  private cache = new Map<string, Location>();

  constructor(private fetch: Fetch) {}

  /** Geocode a place name, cached in memory per place string. */
  async geocode(place: string): Promise<Location> {
    const hit = this.cache.get(place);
    if (hit) return hit;
    const url =
      "https://geocoding-api.open-meteo.com/v1/search?name=" +
      encodeURIComponent(place) +
      "&count=1&language=en&format=json";
    const data = await getJSON(this.fetch, url);
    const r = Array.isArray(data?.results) ? data.results[0] : undefined;
    if (!r || num(r.latitude) === undefined || num(r.longitude) === undefined) {
      throw new PlaceNotFound(place);
    }
    const loc = { name: String(r.name || place), latitude: r.latitude, longitude: r.longitude };
    this.cache.set(place, loc);
    return loc;
  }

  /** Where to forecast: explicit coordinates win over geocoding. */
  async locate(s: Settings): Promise<Location> {
    if (s.latitude !== undefined && s.longitude !== undefined) {
      return {
        name: s.place || `${s.latitude.toFixed(2)}, ${s.longitude.toFixed(2)}`,
        latitude: s.latitude,
        longitude: s.longitude,
      };
    }
    if (!s.place) throw new Error("Set a place in the editor");
    return this.geocode(s.place);
  }

  async forecast(s: Settings): Promise<Forecast> {
    const loc = await this.locate(s);
    const url =
      "https://api.open-meteo.com/v1/forecast" +
      `?latitude=${loc.latitude}&longitude=${loc.longitude}` +
      "&current=temperature_2m,weather_code,is_day" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      `&timezone=auto&forecast_days=${s.days + 1}` +
      (s.units === "fahrenheit" ? "&temperature_unit=fahrenheit" : "");
    return parseForecast(await getJSON(this.fetch, url), loc.name);
  }
}

/** Turn an Open-Meteo forecast response into what the widget shows. */
export function parseForecast(data: any, place: string): Forecast {
  const c = data?.current;
  const d = data?.daily;
  if (!c || !d || !Array.isArray(d.time) || d.time.length === 0) {
    throw new Error("Unexpected forecast response");
  }
  const days: Day[] = d.time.map((date: string, i: number) => ({
    date,
    code: d.weather_code?.[i] ?? -1,
    high: d.temperature_2m_max?.[i] ?? NaN,
    low: d.temperature_2m_min?.[i] ?? NaN,
    rain: typeof d.precipitation_probability_max?.[i] === "number" ? d.precipitation_probability_max[i] : null,
  }));
  return {
    place,
    current: {
      temperature: c.temperature_2m,
      code: c.weather_code,
      isDay: c.is_day !== 0,
    },
    today: days[0],
    days: days.slice(1),
  };
}
