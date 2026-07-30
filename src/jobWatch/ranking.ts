import type { JobWatchResult } from "./types";

function comparableScore(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : -1;
}

export function rankJobWatchResults(
  results: readonly JobWatchResult[],
): JobWatchResult[] {
  return [...results].sort((a, b) => {
    const scoreDifference = comparableScore(b.rankingScore) - comparableScore(a.rankingScore);
    if (scoreDifference !== 0) return scoreDifference;

    const profileMatchDifference = comparableScore(b.matchScore) - comparableScore(a.matchScore);
    if (profileMatchDifference !== 0) return profileMatchDifference;

    const recencyDifference = b.lastSeenAt - a.lastSeenAt;
    if (recencyDifference !== 0) return recencyDifference;

    return a.title.localeCompare(b.title);
  });
}

export function topRankedJobWatchResultIds(
  results: readonly JobWatchResult[],
  requestedCount: number,
): string[] {
  const count = Number.isFinite(requestedCount)
    ? Math.max(0, Math.floor(requestedCount))
    : 0;
  if (!count) return [];
  return rankJobWatchResults(results)
    .slice(0, count)
    .map((result) => result.id);
}
