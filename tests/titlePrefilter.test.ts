import { describe, expect, it } from "vitest";
import { prefilterJobsByTitle, scoreTitleRelevance } from "../src/analysis/titlePrefilter";
import { DEFAULT_PROFILE, type JobPosting, type ProgrammeKnowledge, type StudentProfile } from "../src/types";

const profile: StudentProfile = {
  ...DEFAULT_PROFILE,
  major: "Electrical Engineering",
  department: "Electrical and Electronic Engineering",
  skills: ["Python", "MATLAB"],
  interestedFields: ["Artificial Intelligence"],
  careerInterests: ["Robotics"],
};

function job(id: number, title: string): JobPosting {
  return {
    id: `polyu-${id}`, title, company: "Example", description: "Graduate Position",
    requiredSkills: [], preferredMajors: [], location: "", internshipPeriod: "", categories: ["graduate"],
    url: `https://jobboard-sao.polyu.edu.hk/job-posts?id=${id}`, source: "semantic-dom",
  };
}

const knowledge: ProgrammeKnowledge = {
  queryKey: "beng|example|js0000|2026|example",
  programmeName: "Example Programme",
  programmeCode: "JS0000",
  degreeLevel: "Bachelor",
  department: "Example Department",
  academicYear: "2026/27",
  coreDomains: [],
  coreSubjects: ["Python"],
  curriculumExposure: ["Python programming"],
  careerAreas: ["Electrical Engineer"],
  summary: "Official programme knowledge.",
  confidence: 85,
  identityStatus: "exact",
  status: "researched",
  sources: [{ title: "PolyU", url: "https://www.polyu.edu.hk/study/example" }],
  provider: "openai",
  language: "en",
  researchedAt: new Date().toISOString(),
};

describe("local title prefilter", () => {
  it("prioritizes explicit major, skill, and interest matches without API calls", () => {
    const jobs = [
      job(1, "Marketing Assistant"),
      job(2, "Electrical Engineer Graduate"),
      job(3, "Python Developer"),
      job(4, "Artificial Intelligence Research Intern"),
      job(5, "Project Assistant"),
    ];

    const result = prefilterJobsByTitle(jobs, profile, 3);

    expect(result.selected.map((value) => value.id)).toEqual(["polyu-2", "polyu-3", "polyu-4"]);
    expect(result.excluded.map((value) => value.id)).toEqual(["polyu-1", "polyu-5"]);
    expect(result.estimatedReductionPercent).toBe(40);
  });

  it("keeps ambiguous zero-signal titles in original order to fill the candidate quota", () => {
    const jobs = [job(1, "Project Assistant"), job(2, "General Trainee"), job(3, "Office Coordinator")];
    expect(prefilterJobsByTitle(jobs, profile, 2).selected.map((value) => value.id)).toEqual(["polyu-1", "polyu-2"]);
  });

  it("matches a Chinese job family against an English major", () => {
    expect(scoreTitleRelevance(job(1, "電氣工程師"), profile)).toBe(50);
  });

  it("uses verified programme career areas for job-family recall", () => {
    const sparseProfile = {
      ...DEFAULT_PROFILE,
      degree: "BEng",
      major: "Example",
      programmeCode: "JS0000",
      programmeAcademicYear: "2026",
      department: "Example",
      skills: ["Java"],
    };
    const target = job(1, "Electrical Engineer");

    expect(scoreTitleRelevance(target, sparseProfile, knowledge))
      .toBeGreaterThan(scoreTitleRelevance(target, sparseProfile));
  });

  it("can use a verified literal career area even when it is outside the built-in alias catalog", () => {
    const sparseProfile = {
      ...DEFAULT_PROFILE,
      degree: "BEng",
      major: "Example",
      programmeCode: "JS0000",
      programmeAcademicYear: "2026",
      department: "Example",
    };
    const target = job(1, "Clinical Laboratory Technologist");
    const broadKnowledge = { ...knowledge, careerAreas: ["Clinical Laboratory Technologist"] };

    expect(scoreTitleRelevance(target, sparseProfile, broadKnowledge))
      .toBeGreaterThan(scoreTitleRelevance(target, sparseProfile));
  });

  it("does not convert programme subjects into student skill evidence", () => {
    const sparseProfile = {
      ...DEFAULT_PROFILE,
      degree: "BEng",
      major: "Example",
      programmeCode: "JS0000",
      programmeAcademicYear: "2026",
      department: "Example",
      skills: ["Java"],
    };
    const pythonJob = job(1, "Python Developer");

    expect(scoreTitleRelevance(pythonJob, sparseProfile, knowledge))
      .toBe(scoreTitleRelevance(pythonJob, sparseProfile));
  });

  it("ignores stale or profile-mismatched programme knowledge", () => {
    const matchingProfile = {
      ...DEFAULT_PROFILE,
      degree: "BEng",
      major: "Example",
      programmeCode: "JS0000",
      programmeAcademicYear: "2026",
      department: "Example",
    };
    const target = job(1, "Electrical Engineer");
    const baseline = scoreTitleRelevance(target, matchingProfile);

    expect(scoreTitleRelevance(target, matchingProfile, { ...knowledge, queryKey: "different-profile" }))
      .toBe(baseline);
    expect(scoreTitleRelevance(target, matchingProfile, { ...knowledge, researchedAt: "2000-01-01T00:00:00.000Z" }))
      .toBe(baseline);
  });

  it("does not confuse Java with JavaScript or C with C++ in titles", () => {
    const languageProfile = { ...DEFAULT_PROFILE, skills: ["Java", "C"] };

    expect(scoreTitleRelevance(job(1, "JavaScript and C++ Developer"), languageProfile)).toBe(0);
  });

  it("matches Chinese major phrases locally", () => {
    const chineseProfile = { ...DEFAULT_PROFILE, major: "电气工程" };
    expect(scoreTitleRelevance(job(1, "电气工程实习生"), chineseProfile)).toBeGreaterThan(0);
  });
});
