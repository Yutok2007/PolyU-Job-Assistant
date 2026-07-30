import { describe, expect, it } from "vitest";
import { rankJobWatchResults, topRankedJobWatchResultIds } from "../src/jobWatch/ranking";
import type { JobWatchResult } from "../src/jobWatch/types";

function result(
  id: string,
  rankingScore: number | undefined,
  lastSeenAt: number,
  title = id,
  matchScore = rankingScore,
): JobWatchResult {
  return {
    id,
    watchIds: ["watch-1"],
    source: "polyu",
    sourceJobId: id,
    title,
    url: `https://jobboard-sao.polyu.edu.hk/job-posts?id=${id}`,
    matchScore,
    rankingScore,
    scoreSource: rankingScore === undefined ? undefined : "ai",
    firstSeenAt: 1,
    lastSeenAt,
    status: "new",
    note: "",
  };
}

describe("Job Watch match ranking", () => {
  it("orders higher final AI ranking scores first and uses recency for ties", () => {
    const ranked = rankJobWatchResults([
      result("low", 20, 400),
      result("high-old", 90, 100),
      result("high-new", 90, 300),
      result("unscored", undefined, 500),
    ]);

    expect(ranked.map((item) => item.id)).toEqual([
      "high-new",
      "high-old",
      "low",
      "unscored",
    ]);
  });

  it("uses the company-adjusted ranking score before the raw AI profile match", () => {
    const ranked = rankJobWatchResults([
      result("higher-profile", 80, 200, "Higher profile", 90),
      result("higher-final", 85, 100, "Higher final", 82),
    ]);

    expect(ranked.map((item) => item.id)).toEqual(["higher-final", "higher-profile"]);
  });

  it("does not mutate the stored result order", () => {
    const stored = [result("second", 60, 1), result("first", 80, 1)];

    rankJobWatchResults(stored);

    expect(stored.map((item) => item.id)).toEqual(["second", "first"]);
  });

  it("selects the requested number from the final AI ranking order", () => {
    const stored = [
      result("low", 30, 300),
      result("highest", 90, 100),
      result("middle", 60, 200),
    ];

    expect(topRankedJobWatchResultIds(stored, 2)).toEqual(["highest", "middle"]);
    expect(stored.map((item) => item.id)).toEqual(["low", "highest", "middle"]);
  });

  it("selects all available results when a custom amount is larger and rejects invalid amounts", () => {
    const stored = [result("first", 80, 100), result("second", 60, 200)];

    expect(topRankedJobWatchResultIds(stored, 30)).toEqual(["first", "second"]);
    expect(topRankedJobWatchResultIds(stored, 0)).toEqual([]);
    expect(topRankedJobWatchResultIds(stored, Number.NaN)).toEqual([]);
  });
});
