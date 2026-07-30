import { describe, expect, it } from "vitest";
import {
  matchesJobWatchTextFilters,
  normalizeJobWatchFilters,
  resolveJobWatchCategories,
} from "../src/jobWatch/filters";
import type { JobPosting } from "../src/types";

const JOB: JobPosting = {
  id: "polyu-4201",
  title: "AI Software Engineer",
  company: "Example Technology",
  description: "Build machine learning systems for financial services.",
  requiredSkills: [],
  preferredMajors: [],
  location: "Kowloon, Hong Kong",
  internshipPeriod: "",
  categories: ["graduate"],
  url: "https://jobboard-sao.polyu.edu.hk/job-posts?id=4201",
  source: "semantic-dom",
};

describe("Job Watch local filters", () => {
  it("normalizes unsafe values and removes duplicate rules", () => {
    expect(normalizeJobWatchFilters({
      useProfileCategories: false,
      jobCategories: ["graduate", "graduate", "not-a-category" as never],
      includeKeywords: [" AI ", "AI", ""],
      excludeKeywords: ["sales"],
      locations: [" Hong Kong ", "Hong Kong"],
    })).toEqual({
      useProfileCategories: false,
      jobCategories: ["graduate"],
      includeKeywords: ["AI"],
      excludeKeywords: ["sales"],
      locations: ["Hong Kong"],
    });
  });

  it("uses profile categories dynamically or a saved custom selection", () => {
    expect(resolveJobWatchCategories(normalizeJobWatchFilters({
      useProfileCategories: true,
      jobCategories: ["internship"],
    }), ["graduate", "part-time"])).toEqual(["graduate", "part-time"]);
    expect(resolveJobWatchCategories(normalizeJobWatchFilters({
      useProfileCategories: false,
      jobCategories: ["internship"],
    }), ["graduate"])).toEqual(["internship"]);
  });

  it("applies include, exclude, and location rules without calling AI", () => {
    expect(matchesJobWatchTextFilters(JOB, {
      includeKeywords: ["machine learning"],
      excludeKeywords: [],
      locations: ["Hong Kong"],
    })).toBe(true);
    expect(matchesJobWatchTextFilters(JOB, {
      includeKeywords: ["marketing"],
      excludeKeywords: [],
      locations: [],
    })).toBe(false);
    expect(matchesJobWatchTextFilters(JOB, {
      includeKeywords: ["AI"],
      excludeKeywords: ["financial"],
      locations: ["Kowloon"],
    })).toBe(false);
  });
});
