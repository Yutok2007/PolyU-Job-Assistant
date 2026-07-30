import { describe, expect, it } from "vitest";
import {
  nextSolarTransition,
  parseSolarCoordinates,
  resolveAppearance,
  resolveSolarAppearance,
} from "../src/appearance";

describe("appearance resolution", () => {
  it("keeps explicit day and night modes stable", () => {
    expect(resolveAppearance({ appearance: "light", solarLatitude: "", solarLongitude: "" }, new Date(), true)).toBe("light");
    expect(resolveAppearance({ appearance: "dark", solarLatitude: "", solarLongitude: "" }, new Date(), false)).toBe("dark");
  });

  it("follows the browser system theme", () => {
    const preferences = { appearance: "system" as const, solarLatitude: "", solarLongitude: "" };
    expect(resolveAppearance(preferences, new Date(), false)).toBe("light");
    expect(resolveAppearance(preferences, new Date(), true)).toBe("dark");
  });

  it("falls back to the system theme when solar coordinates are missing or invalid", () => {
    expect(resolveAppearance(
      { appearance: "solar", solarLatitude: "", solarLongitude: "" },
      new Date(),
      true,
    )).toBe("dark");
    expect(parseSolarCoordinates("91", "114")).toBeNull();
    expect(parseSolarCoordinates("22.3193", "114.1694")).toEqual({ latitude: 22.3193, longitude: 114.1694 });
  });

  it("uses Hong Kong sunrise and sunset to resolve the active theme", () => {
    expect(resolveSolarAppearance(22.3193, 114.1694, new Date("2026-07-30T04:00:00.000Z"))).toBe("light");
    expect(resolveSolarAppearance(22.3193, 114.1694, new Date("2026-07-30T16:00:00.000Z"))).toBe("dark");
  });

  it("reports the next local solar transition", () => {
    const now = new Date("2026-07-30T04:00:00.000Z");
    const transition = nextSolarTransition(22.3193, 114.1694, now);
    expect(transition?.kind).toBe("sunset");
    expect(transition?.at.getTime()).toBeGreaterThan(now.getTime());
    expect(transition?.at.getTime()).toBeLessThan(now.getTime() + 24 * 60 * 60 * 1000);
  });
});
