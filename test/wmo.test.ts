import { describe, expect, it } from "vitest";
import { condition } from "../src/wmo";
import { icon } from "../src/icons";

describe("condition", () => {
  it.each([
    [0, "sun", "Clear"],
    [1, "sun", "Mainly clear"],
    [2, "partly-day", "Partly cloudy"],
    [3, "cloud", "Overcast"],
    [45, "fog", "Fog"],
    [48, "fog", "Freezing fog"],
    [51, "drizzle", "Light drizzle"],
    [57, "drizzle", "Freezing drizzle"],
    [61, "rain", "Light rain"],
    [65, "rain", "Heavy rain"],
    [67, "rain", "Freezing rain"],
    [71, "snow", "Light snow"],
    [77, "snow", "Snow grains"],
    [81, "rain", "Showers"],
    [86, "snow", "Snow showers"],
    [95, "thunder", "Thunderstorm"],
    [99, "thunder", "Thunder and hail"],
  ])("maps code %i to %s", (code, kind, label) => {
    expect(condition(code)).toEqual({ icon: kind, label });
  });

  it("uses the moon at night", () => {
    expect(condition(0, false).icon).toBe("moon");
    expect(condition(1, false).icon).toBe("moon");
    expect(condition(2, false).icon).toBe("partly-night");
    expect(condition(63, false).icon).toBe("rain");
  });

  it("falls back to a cloud for unknown codes", () => {
    expect(condition(42)).toEqual({ icon: "cloud", label: "Unknown" });
    expect(condition(-1)).toEqual({ icon: "cloud", label: "Unknown" });
  });
});

describe("icon", () => {
  it("draws every kind as inline SVG", () => {
    for (const k of ["sun", "moon", "cloud", "partly-day", "partly-night", "rain", "drizzle", "snow", "thunder", "fog"] as const) {
      const svg = icon(k, "x");
      expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
      expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg.childElementCount).toBeGreaterThan(0);
    }
  });
});
