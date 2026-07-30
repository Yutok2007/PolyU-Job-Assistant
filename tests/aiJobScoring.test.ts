import { describe, expect, it } from "vitest";
import { applyAiJobResults, applyCompanyResearch } from "../src/analysis/aiJobScoring";
import { rankJobs } from "../src/analysis/scoring";
import { DEFAULT_PROFILE, type JobPosting } from "../src/types";

const profile = {
  ...DEFAULT_PROFILE,
  major: "Electrical Engineering",
  skills: ["Python"],
  interestedFields: ["Robotics"],
};

function job(id: string, title: string): JobPosting {
  return {
    id,
    title,
    company: id === "a" ? "Example Technology" : "Other Company",
    description: "A verified job description",
    requiredSkills: [],
    preferredMajors: [],
    location: "Hong Kong",
    internshipPeriod: "",
    detailCrawlStatus: "verified",
    categories: ["graduate"],
    url: `https://jobboard-sao.polyu.edu.hk/job-posts?id=${id === "a" ? "4201" : "4202"}`,
    source: "semantic-dom",
  };
}

describe("shared AI job scoring", () => {
  it("places analyzed jobs before pending jobs and calculates the fixed-weight AI score", () => {
    const locallyRanked = rankJobs([job("a", "Frontend Engineer"), job("b", "Robotics Engineer")], profile);
    const updated = applyAiJobResults(locallyRanked, [{
      id: "a",
      breakdown: { major: 100, skills: 80, interests: 50, location: 50, period: 100 },
      explanation: "AI explanation",
    }]);

    expect(updated[0]).toMatchObject({
      id: "a",
      aiAnalysisComplete: true,
      matchScore: 84,
      rankingScore: 84,
    });
    expect(updated[1].aiAnalysisComplete).not.toBe(true);
  });

  it("uses the company adjustment only for AI-analyzed jobs", () => {
    const locallyRanked = rankJobs([job("a", "Frontend Engineer"), job("b", "Robotics Engineer")], profile);
    const analyzed = applyAiJobResults(locallyRanked, [{
      id: "a",
      breakdown: { major: 100, skills: 80, interests: 50, location: 50, period: 100 },
      explanation: "AI explanation",
    }]);
    const updated = applyCompanyResearch(analyzed, {
      company: "Example Technology",
      normalizedCompany: "example technology",
      credibilityScore: 100,
      confidence: 100,
      tier: "established-technology",
      summary: "Grounded evidence",
      sources: [{ title: "Official", url: "https://example.com" }],
      status: "researched",
      provider: "openai",
      researchedAt: "2026-07-29T00:00:00.000Z",
    });

    expect(updated.find((item) => item.id === "a")?.rankingScore).toBe(94);
    expect(updated.find((item) => item.id === "b")?.companyReputationScore).toBeUndefined();
  });
});
