import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCachedCompanyResearch, normalizeCompanyName, saveCompanyResearch } from "../src/companyResearchCache";
import type { CompanyCredibilityResearch } from "../src/types";

describe("company research cache", () => {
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

  it("deduplicates company names and reuses a fresh 30-day result", async () => {
    const result: CompanyCredibilityResearch = {
      company: " Example  Technology ",
      normalizedCompany: normalizeCompanyName("Example Technology"),
      location: "Hong Kong",
      credibilityScore: 80,
      confidence: 70,
      tier: "established-technology",
      summary: "Verified",
      sources: [{ title: "Registry", url: "https://example.gov/company" }],
      status: "researched",
      provider: "openai",
      researchedAt: new Date().toISOString(),
    };

    await saveCompanyResearch(result, scope);
    const cached = await getCachedCompanyResearch("example technology", "Hong Kong", scope);

    expect(cached).toMatchObject({ credibilityScore: 80, cached: true });
    expect(await getCachedCompanyResearch("example technology", "Hong Kong", { ...scope, provider: "gemini" })).toBeNull();
    expect(await getCachedCompanyResearch("example technology", "Hong Kong", { ...scope, language: "zh-CN" })).toBeNull();
    expect(await getCachedCompanyResearch("example technology", "Singapore", scope)).toBeNull();
  });

  it("does not persist unsupported guesses", async () => {
    await saveCompanyResearch({
      company: "Unknown",
      normalizedCompany: normalizeCompanyName("Unknown"),
      confidence: 0,
      tier: "unknown",
      summary: "Unsupported",
      sources: [],
      status: "unsupported",
      provider: "deepseek",
      researchedAt: new Date().toISOString(),
    }, scope);

    expect(await getCachedCompanyResearch("Unknown", "", scope)).toBeNull();
  });

  it("expires inconclusive results after 24 hours", async () => {
    const now = Date.now();
    await saveCompanyResearch({
      company: "Ambiguous",
      normalizedCompany: normalizeCompanyName("Ambiguous"),
      confidence: 0,
      tier: "limited-public-evidence",
      summary: "No sources",
      sources: [],
      status: "limited",
      provider: "openai",
      researchedAt: new Date(now - 25 * 60 * 60 * 1000).toISOString(),
    }, scope);

    expect(await getCachedCompanyResearch("Ambiguous", "", scope, now)).toBeNull();
  });
});
