import { describe, expect, it } from "vitest";
import { calculateRankingScore, calculateWeightedScore, companyRankingAdjustment, rankJobs, SCORE_WEIGHTS, scoreJob } from "../src/analysis/scoring";
import { DEFAULT_PROFILE, type JobPosting, type StudentProfile } from "../src/types";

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
});
