import geocode from "./fixtures/geocode-cape-town.json";
import empty from "./fixtures/geocode-empty.json";
import forecast from "./fixtures/forecast-cape-town.json";

export const fixtures = { geocode, empty, forecast };

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** A fake ctx.fetch that answers Open-Meteo URLs and records them. */
export function fakeFetch(opts: { places?: Record<string, unknown>; forecastStatus?: number } = {}) {
  const calls: string[] = [];
  const places = opts.places ?? { "Cape Town": geocode };
  const fn = async (url: string): Promise<Response> => {
    calls.push(url);
    const u = new URL(url);
    if (u.hostname === "geocoding-api.open-meteo.com") {
      return json(places[u.searchParams.get("name") ?? ""] ?? empty);
    }
    if (u.hostname === "api.open-meteo.com") {
      if (opts.forecastStatus && opts.forecastStatus !== 200) return json({ error: true }, opts.forecastStatus);
      return json(forecast);
    }
    throw new Error(`unexpected host ${u.hostname}`);
  };
  return { fn, calls };
}
