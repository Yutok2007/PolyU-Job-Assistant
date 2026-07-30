import { describe, expect, it } from "vitest";
import { jobWatchCsv, jobWatchJson, jobWatchMarkdown } from "../src/jobWatch/export";
import type { JobWatchResult, JobWatchTask } from "../src/jobWatch/types";

const task = {
  id: "watch-1",
  name: "香港 AI",
} as JobWatchTask;

const result: JobWatchResult = {
  id: "polyu:4201",
  watchIds: ["watch-1"],
  source: "polyu",
  sourceJobId: "4201",
  title: "AI Engineer, Graduate",
  company: "Example \"Technology\"",
  location: "Hong Kong",
  url: "https://jobboard-sao.polyu.edu.hk/job-posts?id=4201&t=j",
  matchScore: 82,
  rankingScore: 87,
  scoreSource: "ai",
  firstSeenAt: Date.UTC(2026, 6, 29),
  lastSeenAt: Date.UTC(2026, 6, 29),
  status: "new",
  note: "Follow up",
};

describe("Job Watch export", () => {
  it("writes Excel-friendly UTF-8 CSV with escaped values", () => {
    const csv = jobWatchCsv([result], [task]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Example ""Technology"""');
    expect(csv).toContain('"香港 AI"');
    expect(csv).toContain('"87","82"');
  });

  it("exports complete JSON and readable Markdown", () => {
    expect(JSON.parse(jobWatchJson([result])).results[0].sourceJobId).toBe("4201");
    expect(jobWatchMarkdown([result])).toContain("## 1. AI Engineer, Graduate");
    expect(jobWatchMarkdown([result])).toContain("AI ranking score: 87%");
    expect(jobWatchMarkdown([result])).toContain(result.url);
  });
});
