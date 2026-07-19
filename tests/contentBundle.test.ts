import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_PREFERENCES, DEFAULT_PROFILE } from "../src/types";

describe("production content bundle", () => {
  const bundle = readFileSync(resolve(process.cwd(), "dist/content.js"), "utf8");

  it("does not contain Node-only runtime globals", () => {
    expect(bundle).not.toMatch(/\bprocess\.env\b/);
    expect(bundle).not.toMatch(/\brequire\s*\(/);
  });

  it("executes the real production IIFE and mounts on the Job Board origin", () => {
    document.documentElement.innerHTML = "<head><title>Jobs</title></head><body><main>Authenticated Job Board</main></body>";
    window.history.pushState({}, "", "/jobs");
    delete window.__PJIA_CONTENT_READY__;
    vi.stubGlobal("MutationObserver", class {
      observe(): void {}
      disconnect(): void {}
      takeRecords(): MutationRecord[] { return []; }
    });
    vi.stubGlobal("chrome", {
      runtime: {
        onMessage: { addListener: vi.fn() },
        openOptionsPage: vi.fn(),
        sendMessage: vi.fn(async () => ({
          ok: true,
          state: { profile: DEFAULT_PROFILE, preferences: DEFAULT_PREFERENCES },
        })),
      },
      storage: {
        local: { get: vi.fn(async () => ({})), set: vi.fn(async () => undefined) },
        onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
      },
    });

    window.eval(bundle);

    expect(window.__PJIA_CONTENT_READY__).toBe(true);
    expect(window.__PJIA_CONTENT_ERROR__).toBeUndefined();
    expect(document.getElementById("polyu-job-intelligence-assistant-root")).not.toBeNull();
  });
});
