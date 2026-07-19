import { beforeEach, describe, expect, it, vi } from "vitest";
import { JOB_DATA_CONSENT_VERSION } from "../src/aiConsent";
import { DEFAULT_PREFERENCES, DEFAULT_PROFILE, DEFAULT_PROVIDER_SETTINGS, type JobPosting } from "../src/types";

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

async function loadBackground(consent: boolean, fetchMock: ReturnType<typeof vi.fn>): Promise<RuntimeListener> {
  let listener: RuntimeListener | undefined;
  const providers = {
    ...DEFAULT_PROVIDER_SETTINGS,
    selected: "openai" as const,
    jobDataConsent: consent,
    jobDataConsentVersion: consent ? JOB_DATA_CONSENT_VERSION : "",
    openai: { ...DEFAULT_PROVIDER_SETTINGS.openai, apiKey: "test-key" },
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
});
