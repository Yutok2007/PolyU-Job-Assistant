import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { programmeQueryKey } from "../src/programmeKnowledge";
import { getStoredState, saveProgrammeKnowledge } from "../src/storage";
import { DEFAULT_PROFILE, DEFAULT_PROVIDER_SETTINGS, type ProgrammeKnowledge } from "../src/types";

describe("programme knowledge storage", () => {
  let data: Record<string, unknown>;

  beforeEach(() => {
    data = {};
    const local = {
      get: vi.fn(async (keys?: string | string[] | null) => {
        if (keys == null) return { ...data };
        const names = typeof keys === "string" ? [keys] : keys;
        return Object.fromEntries((names || []).map((key) => [key, data[key]]));
      }),
      set: vi.fn(async (values: Record<string, unknown>) => { Object.assign(data, values); }),
      remove: vi.fn(async (keys: string | string[]) => {
        for (const key of typeof keys === "string" ? [keys] : keys) delete data[key];
      }),
    };
    vi.stubGlobal("chrome", {
      storage: {
        local,
        session: { get: vi.fn(async () => ({})) },
      },
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("persists a sanitized official-source record and deletes it on request", async () => {
    const profile = { ...DEFAULT_PROFILE, major: "Computing", programmeCode: "42477" };
    data.profile = profile;
    data.providers = DEFAULT_PROVIDER_SETTINGS;
    const record: ProgrammeKnowledge = {
      queryKey: programmeQueryKey(profile),
      programmeName: "BSc (Hons) Scheme in Computing and AI",
      programmeCode: "42477",
      degreeLevel: "Bachelor",
      department: "Department of Computing",
      academicYear: "2026/27",
      coreDomains: ["Computing"],
      coreSubjects: ["Data Structures"],
      curriculumExposure: ["Programming"],
      careerAreas: ["Software developer"],
      summary: "Official context.",
      confidence: 90,
      identityStatus: "exact",
      status: "researched",
      sources: [
        { title: "Official", url: "https://www.polyu.edu.hk/study/ug/2026/computing" },
        { title: "Untrusted", url: "https://example.com/computing" },
      ],
      provider: "gemini",
      language: "en",
      researchedAt: "2026-08-03T00:00:00.000Z",
    };

    await saveProgrammeKnowledge(record);
    const stored = await getStoredState();
    expect(stored.programmeKnowledge?.sources).toEqual([
      { title: "Official", url: "https://www.polyu.edu.hk/study/ug/2026/computing" },
    ]);

    await saveProgrammeKnowledge(undefined);
    expect(data.programmeKnowledge).toBeUndefined();
  });
});
