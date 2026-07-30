import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJsonWithTimeout } from "../src/background/requestTimeout";

describe("AI provider request timeout", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("aborts a hung request with the supplied user-facing message", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    })));

    const request = fetchJsonWithTimeout("https://api.example.test", {}, "Timed out", 25);
    const rejection = expect(request).rejects.toThrow("Timed out");
    await vi.advanceTimersByTimeAsync(25);
    await rejection;
  });

  it("keeps the timeout active while a response body is still hanging", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => ({
      ok: true,
      status: 200,
      json: () => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("body aborted");
          error.name = "AbortError";
          reject(error);
        });
      }),
    } as Response)));

    const request = fetchJsonWithTimeout("https://api.example.test", {}, "Body timed out", 25);
    const rejection = expect(request).rejects.toThrow("Body timed out");
    await vi.advanceTimersByTimeAsync(25);
    await rejection;
  });
});
