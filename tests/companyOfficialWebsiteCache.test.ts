import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getCachedOfficialWebsite,
  saveOfficialWebsite,
} from "../src/companyOfficialWebsiteCache";
import { normalizeCompanyName } from "../src/companyResearchCache";
import type { OfficialWebsiteDiscovery } from "../src/types";

describe("official website discovery cache", () => {
  let stored: Record<string, unknown>;
  const scope = { provider: "openai" as const, language: "en" as const };

  beforeEach(() => {
    stored = {};
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: vi.fn(async (key: string) => ({ [key]: stored[key] })),
          set: vi.fn(async (value: Record<string, unknown>) => { Object.assign(stored, value); }),
        },
      },
    });
  });

  function discovery(overrides: Partial<OfficialWebsiteDiscovery> = {}): OfficialWebsiteDiscovery {
    return {
      company: "Example Technology",
      normalizedCompany: normalizeCompanyName("Example Technology"),
      location: "Hong Kong",
      officialWebsite: "https://example.com/",
      confidence: 80,
      status: "verified",
      reason: "Name, address, and business description agree.",
      verificationSignals: ["Company name", "Hong Kong address"],
      sources: [{ title: "example.com", url: "https://example.com/about" }],
      provider: "openai",
      discoveredAt: new Date().toISOString(),
      ...overrides,
    };
  }

  it("reuses a verified official domain for 90 days", async () => {
    const now = Date.now();
    await saveOfficialWebsite(discovery({
      discoveredAt: new Date(now - 89 * 24 * 60 * 60 * 1000).toISOString(),
    }), scope);

    expect(await getCachedOfficialWebsite("Example Technology", "Hong Kong", scope, now))
      .toMatchObject({ officialWebsite: "https://example.com/", cached: true });
  });

  it("expires an inconclusive discovery after 24 hours", async () => {
    const now = Date.now();
    await saveOfficialWebsite(discovery({
      officialWebsite: undefined,
      confidence: 0,
      status: "not-found",
      discoveredAt: new Date(now - 25 * 60 * 60 * 1000).toISOString(),
    }), scope);

    expect(await getCachedOfficialWebsite("Example Technology", "Hong Kong", scope, now)).toBeNull();
  });

  it("does not persist an unverified possible website candidate", async () => {
    await saveOfficialWebsite(discovery({
      officialWebsite: undefined,
      confidence: 35,
      status: "possible",
    }), scope);

    expect(await getCachedOfficialWebsite("Example Technology", "Hong Kong", scope)).toBeNull();
  });
});
