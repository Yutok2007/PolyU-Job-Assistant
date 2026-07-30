import { beforeEach, describe, expect, it, vi } from "vitest";

type RuntimeListener = (message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => boolean;

describe("settings navigation message", () => {
  beforeEach(() => vi.resetModules());

  it("opens profile and advanced hashes from the trusted background context", async () => {
    let listener: RuntimeListener | undefined;
    const createTab = vi.fn(async () => ({}));
    vi.stubGlobal("chrome", {
      runtime: {
        onInstalled: { addListener: vi.fn() },
        onMessage: { addListener: vi.fn((value: RuntimeListener) => { listener = value; }) },
        getURL: vi.fn((path: string) => `chrome-extension://test/${path}`),
        openOptionsPage: vi.fn(),
      },
      tabs: { create: createTab },
      i18n: { getUILanguage: vi.fn(() => "en") },
      storage: {
        local: { get: vi.fn(async () => ({})), set: vi.fn(async () => undefined), remove: vi.fn(async () => undefined) },
        session: {
          get: vi.fn(async () => ({})), set: vi.fn(async () => undefined), remove: vi.fn(async () => undefined),
          setAccessLevel: vi.fn(async () => undefined),
        },
      },
    });
    await import("../src/background/index");

    let response: unknown;
    expect(listener?.({ type: "OPEN_SETTINGS", section: "profile" }, {}, (value) => { response = value; })).toBe(true);
    await vi.waitFor(() => expect(createTab).toHaveBeenCalledWith({ url: "chrome-extension://test/options.html#profile" }));
    expect(response).toEqual({ ok: true });

    response = undefined;
    expect(listener?.({ type: "OPEN_SETTINGS", section: "advanced" }, {}, (value) => { response = value; })).toBe(true);
    await vi.waitFor(() => expect(createTab).toHaveBeenCalledWith({ url: "chrome-extension://test/options.html#advanced" }));
    expect(response).toEqual({ ok: true });
  });
});
