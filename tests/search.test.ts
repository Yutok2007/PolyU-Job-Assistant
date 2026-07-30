import { describe, expect, it } from "vitest";
import { filterJobsForQuery, parseQueryLocally } from "../src/analysis/search";
import type { RankedJob } from "../src/types";

function ranked(id: string, title: string, description: string): RankedJob {
  return {
    id, title, description, company: "Company", requiredSkills: [], preferredMajors: [], location: "Hong Kong", internshipPeriod: "", categories: ["internship"], url: `https://jobboard-sao.polyu.edu.hk/jobs/${id}`, source: "semantic-dom", rank: 1, matchScore: 70, rankingScore: 70, technicalMatchScore: 70, recommendation: "Recommended", reasons: [], breakdown: { major: 70, skills: 70, interests: 70, location: 70, period: 70 },
  };
}

describe("natural language local fallback", () => {
  it("extracts useful keywords and months", () => {
    const filters = parseQueryLocally("Find internships from July to August related to embedded systems or AI. Prefer reputable companies.");
    expect(filters.keywords).toContain("embedded");
    expect(filters.keywords).toContain("systems");
    expect(filters.period).toBe("july to august");
    expect(filters.reputableCompaniesPreferred).toBe(true);
    expect(filters.jobCategories).toEqual(["internship"]);
  });

  it("keeps only jobs matching at least one keyword", () => {
    const jobs = [ranked("a", "Embedded Intern", "Firmware and microcontrollers"), ranked("b", "Marketing Intern", "Social media")];
    const results = filterJobsForQuery(jobs, { keywords: ["embedded", "firmware"], preferredLocations: [], period: "", minimumScore: 0, reputableCompaniesPreferred: false, jobCategories: [] });
    expect(results.map((job) => job.id)).toEqual(["a"]);
    expect(results[0].matchScore).toBeGreaterThan(70);
  });

  it("applies structured location and period filters", () => {
    const jobs = [
      { ...ranked("a", "Embedded Intern", "Work from July to August"), location: "Hong Kong" },
      { ...ranked("b", "Embedded Intern", "Work from July to August"), location: "Singapore" },
    ];
    const results = filterJobsForQuery(jobs, {
      keywords: ["embedded"],
      preferredLocations: ["Hong Kong"],
      period: "July to August",
      minimumScore: 0,
      reputableCompaniesPreferred: false,
      jobCategories: [],
    });
    expect(results.map((job) => job.id)).toEqual(["a"]);
  });

  it("filters by the official PolyU job requirement categories", () => {
    const jobs = [
      { ...ranked("intern", "Engineering Intern", "Placement"), categories: ["internship" as const] },
      { ...ranked("graduate", "Graduate Engineer", "Graduate programme"), categories: ["graduate" as const] },
    ];
    const results = filterJobsForQuery(jobs, {
      keywords: [], preferredLocations: [], period: "", minimumScore: 0,
      reputableCompaniesPreferred: false, jobCategories: ["graduate"],
    });
    expect(results.map((job) => job.id)).toEqual(["graduate"]);
  });

  it("supports a Simplified Chinese local fallback across location aliases", () => {
    const filters = parseQueryLocally("寻找七月至八月在香港的嵌入式系统实习");
    expect(filters.keywords).toContain("嵌入式系统");
    expect(filters.preferredLocations).toContain("香港");
    const result = filterJobsForQuery(
      [{ ...ranked("cn", "嵌入式系统实习生", "实习时间为七月至八月"), location: "Hong Kong" }],
      filters,
    );
    expect(result).toHaveLength(1);
  });
});
