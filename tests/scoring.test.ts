import { describe, expect, it } from "vitest";
import { calculateRankingScore, calculateWeightedScore, companyRankingAdjustment, rankJobs, SCORE_WEIGHTS, scoreJob } from "../src/analysis/scoring";
import { DEFAULT_PROFILE, type JobPosting, type ProgrammeKnowledge, type StudentProfile } from "../src/types";

const profile: StudentProfile = {
  ...DEFAULT_PROFILE,
  major: "Electrical Engineering",
  department: "Electrical and Electronic Engineering",
  yearOfStudy: "Year 1",
  skills: ["Python", "C++", "MATLAB"],
  interestedFields: ["Embedded Systems", "AI"],
  internshipPeriod: "July to August",
  preferredLocations: ["Hong Kong"],
  careerInterests: ["Engineering R&D"],
};

function job(overrides: Partial<JobPosting> = {}): JobPosting {
  return {
    id: "one",
    title: "Embedded Systems Engineering Intern",
    company: "Example Technology",
    description: "Electrical engineering internship using Python, C++, MATLAB and AI for embedded systems R&D during July and August.",
    requiredSkills: ["Python", "C++", "MATLAB"],
    preferredMajors: ["Electrical Engineering"],
    location: "Hong Kong",
    internshipPeriod: "July to August",
    categories: ["internship"],
    url: "https://jobboard-sao.polyu.edu.hk/jobs/one",
    source: "semantic-dom",
    ...overrides,
  };
}

function programmeKnowledge(overrides: Partial<ProgrammeKnowledge> = {}): ProgrammeKnowledge {
  return {
    queryKey: "beng|electrical engineering|js3170|2026|eee",
    programmeName: "BEng in Electrical Engineering",
    programmeCode: "JS3170",
    degreeLevel: "Bachelor",
    department: "Department of Electrical and Electronic Engineering",
    academicYear: "2026/27",
    coreDomains: ["Electrical Engineering"],
    coreSubjects: ["Python"],
    curriculumExposure: ["Python programming"],
    careerAreas: ["AI Engineer"],
    summary: "Official programme knowledge.",
    confidence: 90,
    identityStatus: "exact",
    status: "researched",
    sources: [{ title: "PolyU programme", url: "https://www.polyu.edu.hk/study/example" }],
    provider: "openai",
    language: "en",
    researchedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("job scoring", () => {
  it("applies the required weighted factors", () => {
    const result = scoreJob(job(), profile);
    expect(result.matchScore).toBe(100);
    expect(result.technicalMatchScore).toBe(100);
    expect(result.recommendation).toBe("Highly Recommended");
  });

  it("derives the total only from the five disclosed component scores", () => {
    expect(SCORE_WEIGHTS).toEqual({ major: 0.4, skills: 0.3, interests: 0.15, location: 0.05, period: 0.1 });
    expect(calculateWeightedScore({ major: 80, skills: 70, interests: 60, location: 100, period: 50 })).toBe(72);
    expect(calculateWeightedScore({ major: 100, skills: 0, interests: 100, location: 100, period: 0 })).toBe(60);
  });

  it("keeps company credibility separate and confidence-limits its ranking effect", () => {
    expect(companyRankingAdjustment(undefined, 100)).toBe(0);
    expect(companyRankingAdjustment(100, 100)).toBe(10);
    expect(companyRankingAdjustment(0, 100)).toBe(-10);
    expect(companyRankingAdjustment(100, 30)).toBe(3);
    expect(calculateRankingScore(72, 100, 100)).toBe(82);
    expect(calculateRankingScore(72, undefined, 0)).toBe(72);
  });

  it("ranks higher matches before irrelevant jobs", () => {
    const weak = job({ id: "two", title: "Marketing Assistant", description: "Social media and retail promotions", requiredSkills: [], preferredMajors: [], location: "", internshipPeriod: "" });
    const results = rankJobs([weak, job()], profile);
    expect(results.map((result) => result.id)).toEqual(["one", "two"]);
    expect(results[0].rank).toBe(1);
    expect(results[1].recommendation).toBe("Low Match");
  });

  it("matches Chinese month formats without penalizing locale differences", () => {
    const chineseProfile: StudentProfile = {
      ...DEFAULT_PROFILE,
      major: "电气工程", department: "", yearOfStudy: "Year 1", skills: ["嵌入式系统"],
      interestedFields: ["人工智能"], internshipPeriod: "七月至八月", preferredLocations: ["香港"], careerInterests: [],
    };
    const result = scoreJob(job({
      title: "电气工程实习生", description: "从事嵌入式系统和人工智能项目", requiredSkills: ["嵌入式系统"],
      preferredMajors: ["电气工程"], location: "香港", internshipPeriod: "7月至8月",
    }), chineseProfile);
    expect(result.matchScore).toBe(100);
  });

  it("matches majors and skills across Simplified Chinese, Traditional Chinese, and English", () => {
    const crossLanguageProfile: StudentProfile = {
      ...DEFAULT_PROFILE,
      major: "Electrical Engineering",
      skills: ["Machine Learning", "Embedded Systems"],
    };
    const result = scoreJob(job({
      title: "電氣工程師",
      description: "從事機器學習及嵌入式系統開發",
      requiredSkills: ["機器學習", "嵌入式系統"],
      preferredMajors: ["電機工程"],
      location: "",
      internshipPeriod: "",
    }), crossLanguageProfile);

    expect(result.breakdown.major).toBe(100);
    expect(result.breakdown.skills).toBe(100);
  });

  it("treats adjacent engineering majors as related rather than identical", () => {
    const electricalProfile = { ...DEFAULT_PROFILE, major: "Electrical Engineering" };
    const result = scoreJob(job({
      title: "Electronic Engineering Trainee",
      description: "Electronics product testing",
      preferredMajors: ["Electronic Engineering"],
      requiredSkills: [],
    }), electricalProfile);

    expect(result.breakdown.major).toBeGreaterThanOrEqual(80);
    expect(result.breakdown.major).toBeLessThan(100);
  });

  it("does not treat Java as JavaScript or C as C++", () => {
    const languageProfile = { ...DEFAULT_PROFILE, skills: ["Java", "C"] };
    const result = scoreJob(job({
      title: "JavaScript and C++ Developer",
      description: "Requires JavaScript and C++ only.",
      requiredSkills: ["JavaScript", "C++"],
      preferredMajors: [],
    }), languageProfile);

    expect(result.breakdown.skills).toBe(0);
  });

  it("uses official programme knowledge only for major and job-family recall", () => {
    const sparseProfile = {
      ...DEFAULT_PROFILE,
      degree: "BEng",
      major: "Electrical Engineering",
      programmeCode: "JS3170",
      programmeAcademicYear: "2026",
      department: "EEE",
      skills: ["Java"],
    };
    const aiJob = job({
      title: "AI Engineer",
      description: "Python model development",
      requiredSkills: ["Python"],
      preferredMajors: [],
    });
    const withoutKnowledge = scoreJob(aiJob, sparseProfile);
    const withKnowledge = scoreJob(aiJob, sparseProfile, programmeKnowledge());

    expect(withKnowledge.breakdown.major).toBeGreaterThan(withoutKnowledge.breakdown.major);
    expect(withKnowledge.breakdown.skills).toBe(withoutKnowledge.breakdown.skills);
    expect(withKnowledge.breakdown.skills).toBe(0);
  });
});
