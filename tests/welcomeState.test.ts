import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  markOptionsWelcomeSeen,
  OPTIONS_WELCOME_GUIDE_STORAGE_KEY,
  OPTIONS_WELCOME_GUIDE_VERSION,
  shouldShowOptionsWelcome,
} from "../src/options/welcomeState";

describe("settings welcome persistence", () => {
  const values: Record<string, unknown> = {};

  beforeEach(() => {
    for (const key of Object.keys(values)) delete values[key];
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: vi.fn(async (key: string) => ({ [key]: values[key] })),
          set: vi.fn(async (next: Record<string, unknown>) => { Object.assign(values, next); }),
        },
      },
    });
  });

  it("opens only until the current guide version has been seen", async () => {
    await expect(shouldShowOptionsWelcome()).resolves.toBe(true);
    await markOptionsWelcomeSeen();
    await expect(shouldShowOptionsWelcome()).resolves.toBe(false);
    expect(values[OPTIONS_WELCOME_GUIDE_STORAGE_KEY]).toBe(OPTIONS_WELCOME_GUIDE_VERSION);
  });
});
