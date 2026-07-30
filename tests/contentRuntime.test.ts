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

  it("collects a verified background Job Watch page and reports a complete no-next result", async () => {
    document.body.innerHTML = `
      <section aria-label="Result">
        <a href="/job-posts?id=4201&t=j"><article><h3>AI Engineer</h3><p>Example Technology</p><span>Graduate Position</span></article></a>
        <a href="/job-posts?id=4200&t=j"><article><h3>Data Intern</h3><p>Example Labs</p><span>Internship Position</span></article></a>
      </section>
      <nav aria-label="Pagination"><button type="button" aria-label="Next page" disabled>Next</button></nav>`;
    window.history.pushState({}, "", "/job-posts?t=j");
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

    const response = await new Promise<Record<string, unknown>>((resolve) => {
      expect(messageListeners[0](
        { type: "JOB_WATCH_COLLECT", limit: 100 },
        {},
        (value) => resolve(value as Record<string, unknown>),
      )).toBe(true);
    });
    expect(response).toMatchObject({
      ok: true,
      collected: 2,
      complete: true,
      stopReason: "no-next",
    });
    expect((response.jobs as Array<{ id: string }>).map((job) => job.id)).toEqual(["polyu-4201", "polyu-4200"]);
  });

  it("filters every visible card by saved tags and text rules before returning the local list", async () => {
    document.body.innerHTML = `
      <section aria-label="Result">
        <a href="/job-posts?id=4201&t=j"><article><h3>AI Engineer</h3><p>Example Technology</p><p>Hong Kong</p><span>Graduate Position</span></article></a>
        <a href="/job-posts?id=4200&t=j"><article><h3>Sales Intern</h3><p>Example Labs</p><p>Kowloon</p><span>Internship Position</span></article></a>
      </section>`;
    window.history.pushState({}, "", "/job-posts");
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

    const response = await new Promise<Record<string, unknown>>((resolve) => {
      messageListeners[0]({
        type: "JOB_WATCH_COLLECT",
        limit: 100,
        filters: {
          allowedCategories: ["graduate"],
          includeKeywords: ["AI"],
          excludeKeywords: ["sales"],
          locations: [],
        },
      }, {}, (value) => resolve(value as Record<string, unknown>));
    });

    expect(response).toMatchObject({
      ok: true,
      collected: 1,
      excluded: 1,
      complete: true,
      stopReason: "no-next",
    });
    expect((response.jobs as Array<{ id: string }>).map((job) => job.id)).toEqual(["polyu-4201"]);
  });

  it("stops Job Watch when a verification challenge is visible", async () => {
    document.body.innerHTML = '<main><input type="password" /></main>';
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

    const response = await new Promise<Record<string, unknown>>((resolve) => {
      expect(messageListeners[0](
        { type: "JOB_WATCH_COLLECT", limit: 20 },
        {},
        (value) => resolve(value as Record<string, unknown>),
      )).toBe(true);
    });
    expect(response).toMatchObject({ ok: false, code: "VERIFICATION_REQUIRED" });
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
