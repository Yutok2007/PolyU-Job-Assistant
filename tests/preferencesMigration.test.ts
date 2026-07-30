import { afterEach, describe, expect, it, vi } from "vitest";
import { getPreferences } from "../src/storage";

describe("two-stage preference migration", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("upgrades legacy Top 50 settings to the new 100-title and 40-detail defaults", async () => {
    vi.stubGlobal("chrome", { storage: { local: { get: vi.fn(async () => ({ preferences: { collectionLimit: 50 } })) } } });
    await expect(getPreferences()).resolves.toMatchObject({ collectionLimit: 100, detailAnalysisLimit: 40 });
  });

  it("preserves explicit two-stage limits after they have been saved", async () => {
    vi.stubGlobal("chrome", { storage: { local: { get: vi.fn(async () => ({ preferences: { collectionLimit: 50, detailAnalysisLimit: 20 } })) } } });
    await expect(getPreferences()).resolves.toMatchObject({ collectionLimit: 50, detailAnalysisLimit: 20 });
  });

  it("defaults legacy settings to day mode and preserves an explicit night mode", async () => {
    const get = vi.fn()
      .mockResolvedValueOnce({ preferences: { collectionLimit: 50 } })
      .mockResolvedValueOnce({ preferences: { appearance: "dark", collectionLimit: 100, detailAnalysisLimit: 40 } });
    vi.stubGlobal("chrome", { storage: { local: { get } } });

    await expect(getPreferences()).resolves.toMatchObject({ appearance: "light" });
    await expect(getPreferences()).resolves.toMatchObject({ appearance: "dark" });
  });

  it("preserves automatic appearance settings and safely normalizes their coordinate fields", async () => {
    const get = vi.fn()
      .mockResolvedValueOnce({
        preferences: {
          appearance: "solar",
          solarLatitude: "22.3193",
          solarLongitude: "114.1694",
          collectionLimit: 100,
          detailAnalysisLimit: 40,
        },
      })
      .mockResolvedValueOnce({
        preferences: {
          appearance: "unknown",
          solarLatitude: 22.3193,
          solarLongitude: null,
          collectionLimit: 100,
          detailAnalysisLimit: 40,
        },
      });
    vi.stubGlobal("chrome", { storage: { local: { get } } });

    await expect(getPreferences()).resolves.toMatchObject({
      appearance: "solar",
      solarLatitude: "22.3193",
      solarLongitude: "114.1694",
    });
    await expect(getPreferences()).resolves.toMatchObject({
      appearance: "light",
      solarLatitude: "",
      solarLongitude: "",
    });
  });
});
