import { describe, expect, it, vi } from "vitest";
import { getWidgetPosition, saveWidgetPosition } from "../src/storage";

describe("Job Assistant position storage", () => {
  it("loads a valid local position and saves the next dragged position", async () => {
    const get = vi.fn().mockResolvedValue({ widgetPosition: { x: 320, y: 240 } });
    const set = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("chrome", { storage: { local: { get, set } } });

    await expect(getWidgetPosition()).resolves.toEqual({ x: 320, y: 240 });
    await saveWidgetPosition({ x: 640, y: 360 });

    expect(get).toHaveBeenCalledWith("widgetPosition");
    expect(set).toHaveBeenCalledWith({ widgetPosition: { x: 640, y: 360 } });
  });

  it("ignores malformed stored coordinates", async () => {
    vi.stubGlobal("chrome", { storage: { local: { get: vi.fn().mockResolvedValue({ widgetPosition: { x: "right", y: null } }) } } });
    await expect(getWidgetPosition()).resolves.toBeNull();
  });
});
