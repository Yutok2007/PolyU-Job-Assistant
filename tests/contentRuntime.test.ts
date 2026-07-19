import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-dom/client", () => ({
  createRoot: vi.fn(() => ({ render: vi.fn(), unmount: vi.fn() })),
}));

describe("content-script runtime", () => {
  beforeEach(() => {
    vi.resetModules();
    document.documentElement.innerHTML = "<head><title>Jobs</title></head><body><main>Authenticated Job Board</main></body>";
    window.history.pushState({}, "", "/jobs");
    delete (window as Window & { __PJIA_CONTENT_READY__?: boolean }).__PJIA_CONTENT_READY__;
    delete (window as Window & { __PJIA_CONTENT_ERROR__?: string }).__PJIA_CONTENT_ERROR__;
  });

  it("mounts on an authenticated route and answers a health check even with zero jobs", async () => {
    const messageListeners: Array<(message: unknown, sender: unknown, respond: (value: unknown) => void) => boolean> = [];
    vi.stubGlobal("chrome", {
      runtime: {
        onMessage: { addListener: vi.fn((listener) => messageListeners.push(listener)) },
        openOptionsPage: vi.fn(),
        sendMessage: vi.fn(),
      },
      storage: {
        local: { get: vi.fn().mockResolvedValue({}), set: vi.fn().mockResolvedValue(undefined) },
        onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
      },
    });

    await import("../src/content/index");

    expect(window.__PJIA_CONTENT_READY__).toBe(true);
    expect(document.getElementById("polyu-job-intelligence-assistant-root")).not.toBeNull();
    expect(messageListeners).toHaveLength(1);

    let health: unknown;
    messageListeners[0]({ type: "PJIA_HEALTH_CHECK" }, {}, (value) => { health = value; });
    expect(health).toMatchObject({ ok: true, status: "connected", detectedJobs: 0 });
  });

  it("records a synchronous mount error instead of leaving a false ready flag", async () => {
    vi.stubGlobal("chrome", {
      runtime: {
        onMessage: { addListener: vi.fn() },
        openOptionsPage: vi.fn(),
        sendMessage: vi.fn(),
      },
      storage: {
        local: { get: vi.fn().mockResolvedValue({}), set: vi.fn().mockResolvedValue(undefined) },
        onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
      },
    });
    const attachShadow = vi.spyOn(HTMLElement.prototype, "attachShadow").mockImplementation(() => {
      throw new Error("shadow mount failed");
    });

    await expect(import("../src/content/index")).rejects.toThrow("shadow mount failed");
    expect(window.__PJIA_CONTENT_READY__).toBe(false);
    expect(window.__PJIA_CONTENT_ERROR__).toBe("shadow mount failed");
    attachShadow.mockRestore();
  });
});
