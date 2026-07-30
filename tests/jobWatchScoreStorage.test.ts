import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getJobWatchResults,
  mergeJobWatchRun,
  syncJobWatchAiScores,
} from "../src/jobWatch/storage";
import type { JobPosting, RankedJob } from "../src/types";
import type { JobWatchResult, JobWatchTask } from "../src/jobWatch/types";

const task = {
  id: "watch-1",
  name: "AI roles",
  source: "polyu",
} as JobWatchTask;

const posting: JobPosting = {
  id: "polyu-4201",
  title: "AI Engineer",
  company: "Example Technology",
  description: "Verified details",
  requiredSkills: ["Python"],
  preferredMajors: ["Engineering"],
  location: "Hong Kong",
  internshipPeriod: "",
  closingDate: "2026-10-01",
  detailCrawlStatus: "verified",
  categories: ["graduate"],
  url: "https://jobboard-sao.polyu.edu.hk/job-posts?id=4201&t=j",
  source: "semantic-dom",
};

describe("Job Watch AI score storage", () => {
  let storageState: Record<string, unknown>;

  beforeEach(() => {
    storageState = {};
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: vi.fn(async (key: string) => ({ [key]: storageState[key] })),
          set: vi.fn(async (patch: Record<string, unknown>) => {
            Object.assign(storageState, patch);
          }),
        },
      },
    });
  });

  it("removes legacy local-rule scores instead of presenting them as AI scores", async () => {
    storageState.jobWatchResultsV1 = [{
      id: "polyu:4201",
      watchIds: ["watch-1"],
      source: "polyu",
      sourceJobId: "4201",
      title: "AI Engineer",
      url: posting.url,
      matchScore: 56,
      rankingScore: 56,
      firstSeenAt: 1,
      lastSeenAt: 1,
      status: "new",
      note: "",
    } satisfies JobWatchResult];

    const [migrated] = await getJobWatchResults();

    expect(migrated.matchScore).toBeUndefined();
    expect(migrated.rankingScore).toBeUndefined();
    expect(storageState.jobWatchResultsV1).toEqual([
      expect.not.objectContaining({ matchScore: expect.anything() }),
    ]);
  });

  it("stores scheduled and manual analysis using the same AI score fields", async () => {
    await mergeJobWatchRun(task, [{
      ...posting,
      aiAnalysisComplete: true,
      aiMatchScore: 84,
      rankingScore: 90,
    }], Date.UTC(2026, 6, 29));

    let [saved] = await getJobWatchResults();
    expect(saved).toMatchObject({
      matchScore: 84,
      rankingScore: 90,
      scoreSource: "ai",
    });

    await syncJobWatchAiScores([{
      ...posting,
      rank: 1,
      matchScore: 86,
      rankingScore: 93,
      technicalMatchScore: 90,
      recommendation: "Highly Recommended",
      reasons: ["AI result"],
      breakdown: { major: 100, skills: 90, interests: 60, location: 50, period: 80 },
      aiAnalysisComplete: true,
    } satisfies RankedJob], Date.UTC(2026, 6, 30));

    [saved] = await getJobWatchResults();
    expect(saved).toMatchObject({
      matchScore: 86,
      rankingScore: 93,
      scoreSource: "ai",
      aiAnalyzedAt: Date.UTC(2026, 6, 30),
    });
  });
});
