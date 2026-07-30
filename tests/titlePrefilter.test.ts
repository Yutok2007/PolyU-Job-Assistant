import { describe, expect, it } from "vitest";
import { prefilterJobsByTitle, scoreTitleRelevance } from "../src/analysis/titlePrefilter";
import { DEFAULT_PROFILE, type JobPosting, type StudentProfile } from "../src/types";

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

  it("matches Chinese major phrases locally", () => {
    const chineseProfile = { ...DEFAULT_PROFILE, major: "电气工程" };
    expect(scoreTitleRelevance(job(1, "电气工程实习生"), chineseProfile)).toBeGreaterThan(0);
  });
});
