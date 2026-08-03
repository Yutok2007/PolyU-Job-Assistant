import { describe, expect, it } from "vitest";
import {
  isOfficialPolyuUrl,
  programmeKnowledgeIsFresh,
  programmeKnowledgeIsUsable,
  programmeKnowledgeMatchesProfile,
  programmeKnowledgeMatchingTerms,
  programmeQueryKey,
  sanitizeProgrammeKnowledge,
} from "../src/programmeKnowledge";
import { DEFAULT_PROFILE, type ProgrammeKnowledge } from "../src/types";

const profile = {
  ...DEFAULT_PROFILE,
  degree: "BEng (Hons)",
  major: "Electrical Engineering",
  programmeCode: "42470",
  programmeAcademicYear: "2026/27",
  department: "Department of Electrical and Electronic Engineering",
};

function knowledge(overrides: Partial<ProgrammeKnowledge> = {}): ProgrammeKnowledge {
  return {
    queryKey: programmeQueryKey(profile),
    programmeName: "BEng (Hons) Scheme in Electrical Engineering",
    programmeCode: "42470",
    degreeLevel: "Bachelor",
    department: "Department of Electrical and Electronic Engineering",
    academicYear: "2026/27",
    coreDomains: ["Power systems", "Control"],
    coreSubjects: ["Electrical Machines"],
    curriculumExposure: ["Circuits"],
    careerAreas: ["Electrical engineer"],
    summary: "Official programme context.",
    confidence: 90,
    identityStatus: "exact",
    status: "researched",
    sources: [{ title: "PolyU programme", url: "https://www.polyu.edu.hk/study/ug/jupas/2026/js3170" }],
    provider: "openai",
    language: "en",
    researchedAt: new Date("2026-08-01T00:00:00.000Z").toISOString(),
    ...overrides,
  };
}

describe("PolyU programme knowledge", () => {
  it("accepts only secure official PolyU sources and rejects lookalikes and the Job Board", () => {
    expect(isOfficialPolyuUrl("https://www.polyu.edu.hk/study/ug/jupas/2026/js3170")).toBe(true);
    expect(isOfficialPolyuUrl("https://www38.polyu.edu.hk/ePublic/subject-search.jsf")).toBe(true);
    expect(isOfficialPolyuUrl("http://www.polyu.edu.hk/study")).toBe(false);
    expect(isOfficialPolyuUrl("https://polyu.edu.hk.evil.example/study")).toBe(false);
    expect(isOfficialPolyuUrl("https://jobboard-sao.polyu.edu.hk/job-posts")).toBe(false);
    expect(isOfficialPolyuUrl("https://user:secret@www.polyu.edu.hk/study")).toBe(false);
  });

  it("binds cached research to every academic identity field", () => {
    const result = knowledge();
    expect(programmeKnowledgeMatchesProfile(result, profile)).toBe(true);
    expect(programmeKnowledgeMatchesProfile(result, { ...profile, programmeAcademicYear: "2027/28" })).toBe(false);
    expect(programmeKnowledgeMatchesProfile(result, { ...profile, major: "Electronic Engineering" })).toBe(false);
    expect(programmeKnowledgeIsUsable(result, profile, Date.parse("2026-08-03T00:00:00.000Z"))).toBe(true);
    expect(programmeKnowledgeIsUsable(result, { ...profile, programmeCode: "42471" }, Date.parse("2026-08-03T00:00:00.000Z"))).toBe(false);
  });

  it("uses a 90-day TTL for verified research and a 24-hour TTL for limited results", () => {
    const researchedAt = Date.parse("2026-01-01T00:00:00.000Z");
    expect(programmeKnowledgeIsFresh(knowledge({ researchedAt: new Date(researchedAt).toISOString() }), researchedAt + 89 * 86_400_000)).toBe(true);
    expect(programmeKnowledgeIsFresh(knowledge({ researchedAt: new Date(researchedAt).toISOString() }), researchedAt + 91 * 86_400_000)).toBe(false);
    expect(programmeKnowledgeIsFresh(knowledge({ status: "limited", researchedAt: new Date(researchedAt).toISOString() }), researchedAt + 23 * 3_600_000)).toBe(true);
    expect(programmeKnowledgeIsFresh(knowledge({ status: "limited", researchedAt: new Date(researchedAt).toISOString() }), researchedAt + 25 * 3_600_000)).toBe(false);
  });

  it("removes non-official citations and never exposes limited curriculum terms to matching", () => {
    const sanitized = sanitizeProgrammeKnowledge({
      ...knowledge(),
      sources: [
        { title: "Official", url: "https://www.polyu.edu.hk/study/ug/jupas/2026/js3170" },
        { title: "Untrusted", url: "https://example.com/polyu" },
      ],
    });
    expect(sanitized?.sources).toEqual([
      { title: "Official", url: "https://www.polyu.edu.hk/study/ug/jupas/2026/js3170" },
    ]);
    expect(programmeKnowledgeMatchingTerms(sanitized)).toContain("Power systems");
    expect(programmeKnowledgeMatchingTerms(sanitized)).not.toContain("Electrical Machines");
    expect(programmeKnowledgeMatchingTerms(knowledge({ status: "limited" }))).toEqual([]);
    expect(programmeKnowledgeMatchingTerms(knowledge({ identityStatus: "ambiguous" }))).toEqual([]);
  });
});
