import { describe, expect, it } from "vitest";
import { OpenMeteo, PlaceNotFound, parseForecast, readSettings } from "../src/api";
import { fakeFetch, fixtures } from "./helpers";

describe("readSettings", () => {
  it("applies defaults", () => {
    expect(readSettings({})).toEqual({ place: "Cape Town", latitude: undefined, longitude: undefined, days: 5, units: "celsius" });
  });
  it("clamps days and ignores bad coordinates", () => {
    const s = readSettings({ days: 12, latitude: 200, longitude: 10, units: "fahrenheit" });
    expect(s.days).toBe(7);
    expect(s.latitude).toBeUndefined();
    expect(s.units).toBe("fahrenheit");
    expect(readSettings({ days: 1 }).days).toBe(3);
  });
});

describe("geocode then forecast", () => {
  it("geocodes the place, then asks for the forecast at its coordinates", async () => {
    const { fn, calls } = fakeFetch();
    const api = new OpenMeteo(fn);
    const f = await api.forecast(readSettings({ place: "Cape Town", days: 5 }));
    expect(calls).toHaveLength(2);
    const g = new URL(calls[0]);
    expect(g.hostname).toBe("geocoding-api.open-meteo.com");
    expect(g.searchParams.get("name")).toBe("Cape Town");
    expect(g.searchParams.get("count")).toBe("1");
    const q = new URL(calls[1]);
    expect(q.hostname).toBe("api.open-meteo.com");
    expect(q.pathname).toBe("/v1/forecast");
    expect(q.searchParams.get("latitude")).toBe("-33.92584");
    expect(q.searchParams.get("longitude")).toBe("18.42322");
    expect(q.searchParams.get("current")).toBe("temperature_2m,weather_code,is_day");
    expect(q.searchParams.get("daily")).toBe("weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max");
    expect(q.searchParams.get("timezone")).toBe("auto");
    expect(q.searchParams.get("forecast_days")).toBe("6");
    expect(q.searchParams.has("temperature_unit")).toBe(false);

    expect(f.place).toBe("Cape Town");
    expect(f.current).toEqual({ temperature: 16.2, code: 0, isDay: false });
    expect(f.today).toMatchObject({ date: "2026-12-30", code: 45, high: 23.8, low: 14.9 });
    expect(f.days[0]).toEqual({ date: "2026-12-31", code: 53, high: 23.2, low: 17.0, rain: 90 });
  });

  it("caches geocoding per place string", async () => {
    const { fn, calls } = fakeFetch();
    const api = new OpenMeteo(fn);
    const s = readSettings({ place: "Cape Town" });
    await api.forecast(s);
    await api.forecast(s);
    expect(calls.filter((u) => u.includes("geocoding-api"))).toHaveLength(1);
    expect(calls.filter((u) => u.includes("api.open-meteo.com/v1/forecast"))).toHaveLength(2);
  });

  it("skips geocoding when latitude and longitude are both set", async () => {
    const { fn, calls } = fakeFetch();
    const api = new OpenMeteo(fn);
    const f = await api.forecast(readSettings({ place: "Home", latitude: 51.5, longitude: -0.12, units: "fahrenheit" }));
    expect(calls).toHaveLength(1);
    const q = new URL(calls[0]);
    expect(q.searchParams.get("latitude")).toBe("51.5");
    expect(q.searchParams.get("temperature_unit")).toBe("fahrenheit");
    expect(f.place).toBe("Home");
  });

  it("geocodes when only one coordinate is set", async () => {
    const { fn, calls } = fakeFetch();
    await new OpenMeteo(fn).forecast(readSettings({ place: "Cape Town", latitude: 51.5 }));
    expect(calls[0]).toContain("geocoding-api");
  });

  it("reports an unknown place", async () => {
    const { fn, calls } = fakeFetch();
    const err = await new OpenMeteo(fn).forecast(readSettings({ place: "Atlantis" })).catch((e) => e);
    expect(err).toBeInstanceOf(PlaceNotFound);
    expect(err.message).toBe("Couldn't find Atlantis");
    expect(calls).toHaveLength(1);
  });

  it("fails on an HTTP error", async () => {
    const { fn } = fakeFetch({ forecastStatus: 502 });
    await expect(new OpenMeteo(fn).forecast(readSettings({}))).rejects.toThrow("HTTP 502");
  });
});

describe("parseForecast", () => {
  it("rejects a response without daily data", () => {
    expect(() => parseForecast({ current: {} }, "x")).toThrow();
  });
  it("keeps all days after today", () => {
    expect(parseForecast(fixtures.forecast, "x").days).toHaveLength(7);
  });
});
