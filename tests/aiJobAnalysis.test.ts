import { beforeEach, describe, expect, it, vi } from "vitest";
import { JOB_DATA_CONSENT_VERSION } from "../src/aiConsent";
import { DEFAULT_PREFERENCES, DEFAULT_PROFILE, DEFAULT_PROVIDER_SETTINGS, type AiProvider, type JobPosting } from "../src/types";

type RuntimeListener = (message: unknown, sender: unknown, sendResponse: (response: any) => void) => boolean;

const jobs: JobPosting[] = [1, 2].map((id) => ({
  id: `polyu-${id}`,
  title: `Engineering Assistant ${id}`,
  company: "Example Company",
  description: "Posting Date: 2027-07-01. Required skills: Python. Electrical Engineering preferred.",
  requiredSkills: [],
  preferredMajors: [],
  location: "Hong Kong",
  internshipPeriod: "one year",
  categories: ["graduate"],
  url: `https://jobboard-sao.polyu.edu.hk/job-posts?id=${id}`,
  source: "semantic-dom",
}));

async function loadBackground(consent: boolean, fetchMock: ReturnType<typeof vi.fn>, selected: AiProvider = "openai"): Promise<RuntimeListener> {
  let listener: RuntimeListener | undefined;
  const providers = {
    ...DEFAULT_PROVIDER_SETTINGS,
    selected,
    jobDataConsent: consent,
    jobDataConsentVersion: consent ? JOB_DATA_CONSENT_VERSION : "",
    [selected]: { ...DEFAULT_PROVIDER_SETTINGS[selected], apiKey: "test-key" },
  };
  const stored = { profile: { ...DEFAULT_PROFILE, fullName: "Private Name", email: "private@example.com", phone: "1234", major: "Electrical Engineering" }, preferences: DEFAULT_PREFERENCES, providers };
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("chrome", {
    runtime: {
      onInstalled: { addListener: vi.fn() },
      onMessage: { addListener: vi.fn((value: RuntimeListener) => { listener = value; }) },
      getURL: vi.fn((path: string) => `chrome-extension://test/${path}`),
      openOptionsPage: vi.fn(),
    },
    tabs: { create: vi.fn(async () => ({})) },
    i18n: { getUILanguage: vi.fn(() => "en") },
    storage: {
      local: { get: vi.fn(async () => stored), set: vi.fn(async () => undefined), remove: vi.fn(async () => undefined) },
      session: {
        get: vi.fn(async () => ({})), set: vi.fn(async () => undefined), remove: vi.fn(async () => undefined),
        setAccessLevel: vi.fn(async () => undefined),
      },
    },
  });
  await import("../src/background/index");
  if (!listener) throw new Error("Background listener was not registered");
  return listener;
}

function send(listener: RuntimeListener, message: unknown): Promise<any> {
  return new Promise((resolve) => {
    expect(listener(message, {}, resolve)).toBe(true);
  });
}

describe("individual authenticated-job AI analysis", () => {
  beforeEach(() => vi.resetModules());

  it("blocks the request before fetch when the current consent notice is not accepted", async () => {
    const fetchMock = vi.fn();
    const listener = await loadBackground(false, fetchMock);

    const response = await send(listener, { type: "AI_ANALYZE_JOBS", jobs: [jobs[0]] });

    expect(response.ok).toBe(false);
    expect(response.error).toContain("accept the authenticated job-data notice");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends only one job and omits direct contact details from the matching profile", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ jobs: [{ id: "polyu-1", explanation: "Analyzed" }] }) } }] }),
    }));
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, { type: "AI_ANALYZE_JOBS", jobs });

    expect(response.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const fetchCall = fetchMock.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit];
    const request = JSON.parse(fetchCall[1].body as string);
    const payload = JSON.parse(request.messages[1].content as string);
    expect(payload.jobs).toHaveLength(1);
    expect(payload.jobs[0].id).toBe("polyu-1");
    expect(payload.profile).not.toHaveProperty("fullName");
    expect(payload.profile).not.toHaveProperty("email");
    expect(payload.profile).not.toHaveProperty("phone");
  });

  it("sanitizes CV text and accepts only matching-related AI fields", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              fullName: "Returned Private Name",
              email: "returned@example.com",
               summary: "Returned personal summary",
               graduationYear: "2030",
               major: "Computer Science",
              skills: ["Python"],
              internshipExperiences: ["Software engineering intern"],
            }),
          },
        }],
      }),
    }));
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, {
      type: "AI_PARSE_CV",
      cvText: [
        "Private Name",
        "private@example.com · +852 9123 4567",
        "Personal Summary",
        "A private personal statement.",
        "Skills",
        "Python",
        "Internship Experience",
        "Software engineering intern",
      ].join("\n"),
    });

    expect(response.ok).toBe(true);
    expect(response.profile).toMatchObject({
      major: "Computer Science",
      skills: ["Python"],
      internshipExperiences: ["Software engineering intern"],
    });
    expect(response.profile).not.toHaveProperty("fullName");
    expect(response.profile).not.toHaveProperty("email");
    expect(response.profile).not.toHaveProperty("summary");
    expect(response.profile).not.toHaveProperty("graduationYear");
    const request = JSON.parse((fetchMock.mock.calls[0] as unknown as [unknown, RequestInit])[1].body as string);
    expect(request.messages[1].content).not.toContain("Private Name");
    expect(request.messages[1].content).not.toContain("private@example.com");
    expect(request.messages[1].content).not.toContain("9123 4567");
    expect(request.messages[1].content).not.toContain("private personal statement");
    expect(request.messages[1].content).toContain("Python");
  });

  it("uses OpenAI Responses web search and keeps clickable source metadata", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        output: [
          { type: "web_search_call", action: { sources: [{ title: "Companies Registry", url: "https://example.gov/company" }] } },
          { type: "message", content: [{
            type: "output_text",
            text: JSON.stringify({ tier: "established-technology", credibilityScore: 84, confidence: 76, summary: "A verifiable technology company." }),
            annotations: [{ type: "url_citation", title: "Business report", url: "https://news.example/company" }],
          }] },
        ],
      }),
    }));
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, { type: "AI_RESEARCH_COMPANY", company: "Example Technology", location: "Hong Kong" });

    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({
      credibilityScore: 84,
      confidence: 76,
      tier: "established-technology",
      status: "researched",
      provider: "openai",
    });
    expect(response.result.sources).toHaveLength(2);
    const [endpoint, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(endpoint).toBe("https://api.openai.com/v1/responses");
    const request = JSON.parse(init.body as string);
    expect(request.tools).toEqual([{ type: "web_search", search_context_size: "low" }]);
    expect(request.input).toContain("Example Technology");
    expect(request.input).not.toContain("Private Name");
  });

  it("does not invent a company score when web search returns no sources", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({ tier: "established-enterprise", credibilityScore: 90, confidence: 90, summary: "Claimed result" }), annotations: [] }] }] }),
    }));
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, { type: "AI_RESEARCH_COMPANY", company: "Ambiguous Company" });

    expect(response.ok).toBe(true);
    expect(response.result.credibilityScore).toBeUndefined();
    expect(response.result).toMatchObject({ confidence: 0, tier: "limited-public-evidence", status: "limited", sources: [] });
  });

  it("uses a second grounded search to discover an official website but keeps an official-only result neutral", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          output: [{
            type: "message",
            content: [{
              type: "output_text",
              text: JSON.stringify({
                tier: "limited-public-evidence",
                credibilityScore: 50,
                confidence: 10,
                summary: "Independent evidence was insufficient.",
              }),
              annotations: [],
            }],
          }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          output: [
            { type: "web_search_call", action: { sources: [{ title: "example.com", url: "https://example.com/about" }] } },
            {
              type: "message",
              content: [{
                type: "output_text",
                text: JSON.stringify({
                  identityStatus: "exact",
                  officialWebsite: "https://example.com/about",
                  websiteConfidence: 82,
                  websiteReason: "The company name, Hong Kong address, and contact domain agree.",
                  verificationChecks: {
                    companyName: true,
                    locationOrAddress: true,
                    businessScope: true,
                    contactEmailDomain: true,
                  },
                  verificationSignals: ["Exact company name", "Hong Kong address", "Matching email domain"],
                  tier: "small-or-local",
                  credibilityScore: 70,
                  confidence: 60,
                  summary: "Only the employer website was found.",
                }),
              }],
            },
          ],
        }),
      });
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, {
      type: "AI_RESEARCH_COMPANY",
      company: "Example Technology",
      location: "Hong Kong",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(response.result).toMatchObject({
      officialWebsite: "https://example.com/",
      officialWebsiteConfidence: 82,
      officialWebsiteStatus: "verified",
      confidence: 0,
      tier: "limited-public-evidence",
      status: "limited",
    });
    expect(response.result.credibilityScore).toBeUndefined();
    const fallbackRequest = JSON.parse((fetchMock.mock.calls[1] as unknown as [unknown, RequestInit])[1].body as string);
    expect(fallbackRequest.input).toContain("official website");
    expect(fallbackRequest.input).toContain("Do not choose the first result automatically");
  });

  it("does not treat an unbacked website candidate as official or as independent credibility evidence", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          output: [{
            type: "message",
            content: [{
              type: "output_text",
              text: JSON.stringify({
                tier: "limited-public-evidence",
                credibilityScore: 90,
                confidence: 10,
                summary: "No independent evidence was found.",
              }),
              annotations: [],
            }],
          }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          output: [
            {
              type: "web_search_call",
              action: { sources: [{ title: "Unrelated directory", url: "https://directory.example/other-company" }] },
            },
            {
              type: "message",
              content: [{
                type: "output_text",
                text: JSON.stringify({
                  identityStatus: "exact",
                  officialWebsite: "https://hallucinated.example/about",
                  websiteConfidence: 90,
                  websiteReason: "The answer claimed a match, but no cited source used this domain.",
                  verificationChecks: {
                    companyName: true,
                    locationOrAddress: true,
                    businessScope: true,
                    contactEmailDomain: false,
                  },
                  verificationSignals: ["Claimed company name", "Claimed location"],
                  tier: "growth-stage",
                  credibilityScore: 85,
                  confidence: 80,
                  summary: "Unsupported reassessment.",
                }),
              }],
            },
          ],
        }),
      });
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, {
      type: "AI_RESEARCH_COMPANY",
      company: "Example Technology",
      location: "Hong Kong",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(response.result).toMatchObject({
      officialWebsiteStatus: "possible",
      confidence: 0,
      tier: "limited-public-evidence",
      status: "limited",
      sources: [],
    });
    expect(response.result.officialWebsite).toBeUndefined();
    expect(response.result.credibilityScore).toBeUndefined();
  });

  it("keeps the initial evidence result when the official-website fallback request fails", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          output: [
            {
              type: "web_search_call",
              action: { sources: [{ title: "Companies Registry", url: "https://registry.example/company" }] },
            },
            {
              type: "message",
              content: [{
                type: "output_text",
                text: JSON.stringify({
                  tier: "small-or-local",
                  credibilityScore: 65,
                  confidence: 20,
                  summary: "One independent source was found.",
                }),
              }],
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ error: { message: "Search temporarily unavailable" } }),
      });
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, {
      type: "AI_RESEARCH_COMPANY",
      company: "Example Technology",
      location: "Hong Kong",
    });

    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({
      credibilityScore: 65,
      confidence: 20,
      tier: "small-or-local",
      status: "limited",
      officialWebsiteStatus: "search-failed",
    });
    expect(response.result.sources).toHaveLength(1);
    expect(response.result.officialWebsiteReason).toContain("Search temporarily unavailable");
  });

  it("stops with a neutral company factor when the official identity remains ambiguous", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          output: [
            { type: "web_search_call", action: { sources: [{ title: "Directory", url: "https://directory.example/company" }] } },
            { type: "message", content: [{ type: "output_text", text: JSON.stringify({
              tier: "growth-stage",
              credibilityScore: 75,
              confidence: 20,
              summary: "One weak source.",
            }) }] },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          output: [
            { type: "web_search_call", action: { sources: [
              { title: "First company", url: "https://first.example/about" },
              { title: "Second company", url: "https://second.example/about" },
            ] } },
            { type: "message", content: [{ type: "output_text", text: JSON.stringify({
              identityStatus: "ambiguous",
              officialWebsite: "",
              websiteConfidence: 15,
              websiteReason: "Two same-name companies could not be separated.",
              verificationSignals: [],
              tier: "unknown",
              credibilityScore: 50,
              confidence: 10,
              summary: "Identity is ambiguous.",
            }) }] },
          ],
        }),
      });
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, {
      type: "AI_RESEARCH_COMPANY",
      company: "Same Name Limited",
      location: "Hong Kong",
    });

    expect(response.result).toMatchObject({
      officialWebsiteStatus: "ambiguous",
      confidence: 0,
      tier: "limited-public-evidence",
      status: "limited",
    });
    expect(response.result.officialWebsite).toBeUndefined();
    expect(response.result.credibilityScore).toBeUndefined();
  });

  it("treats multiple links from one base domain as one independent source", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        output: [
          { type: "web_search_call", action: { sources: [
            { title: "Company page", url: "https://www.example.com/company" },
            { title: "Company newsroom", url: "https://news.example.com/company" },
          ] } },
          { type: "message", content: [{ type: "output_text", text: JSON.stringify({ tier: "established-enterprise", credibilityScore: 88, confidence: 85, summary: "Same-domain evidence." }) }] },
        ],
      }),
    }));
    const listener = await loadBackground(true, fetchMock);

    const response = await send(listener, { type: "AI_RESEARCH_COMPANY", company: "Same Domain Company" });

    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({ credibilityScore: 88, confidence: 30, status: "limited" });
    expect(response.result.sources).toHaveLength(2);
  });

  it("uses Gemini Google Search grounding and extracts its cited web chunks", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: { parts: [{ text: JSON.stringify({ tier: "growth-stage", credibilityScore: 72, confidence: 65, summary: "Public identity verified." }) }] },
          groundingMetadata: {
            groundingChunks: [
              { web: { title: "registry.gov.hk", uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/one" } },
              { web: { title: "business.example.com", uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/two" } },
            ],
          },
        }],
      }),
    }));
    const listener = await loadBackground(true, fetchMock, "gemini");

    const response = await send(listener, { type: "AI_RESEARCH_COMPANY", company: "Growth Company", location: "Hong Kong" });

    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({ provider: "gemini", tier: "growth-stage", credibilityScore: 72, confidence: 65, status: "researched" });
    expect(response.result.sources.map((source: { url: string }) => source.url)).toEqual([
      "https://vertexaisearch.cloud.google.com/grounding-api-redirect/one",
      "https://vertexaisearch.cloud.google.com/grounding-api-redirect/two",
    ]);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const request = JSON.parse(init.body as string);
    expect(request.tools).toEqual([{ google_search: {} }]);
  });

  it("keeps the company factor neutral with DeepSeek instead of pretending it searched", async () => {
    const fetchMock = vi.fn();
    const listener = await loadBackground(true, fetchMock, "deepseek");

    const response = await send(listener, { type: "AI_RESEARCH_COMPANY", company: "Example Company" });

    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({ provider: "deepseek", status: "unsupported", confidence: 0, tier: "unknown" });
    expect(response.result.credibilityScore).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
