import { normalize } from "./scoring";
import type { JobPosting, StudentProfile } from "../types";

export interface TitlePrefilterResult {
  selected: JobPosting[];
  excluded: JobPosting[];
  scores: Record<string, number>;
  estimatedReductionPercent: number;
}

function looseTokenMatch(left: string, right: string): boolean {
  if (left === right) return true;
  const shortest = Math.min(left.length, right.length);
  return shortest >= 5 && (left.startsWith(right) || right.startsWith(left));
}

function termCoverage(term: string, title: string, titleTokens: string[]): number {
  const normalizedTerm = normalize(term);
  if (!normalizedTerm) return 0;
  if (title.includes(normalizedTerm)) return 1;
  const tokens = normalizedTerm.split(" ").filter((token) => token.length >= 2);
  if (!tokens.length) return 0;
  const matches = tokens.filter((token) => titleTokens.some((titleToken) => looseTokenMatch(token, titleToken))).length;
  return matches / tokens.length;
}

function strongestCoverage(terms: string[], title: string, titleTokens: string[]): number {
  return terms.reduce((best, term) => Math.max(best, termCoverage(term, title, titleTokens)), 0);
}

export function scoreTitleRelevance(job: Pick<JobPosting, "title">, profile: StudentProfile): number {
  const title = normalize(job.title);
  const titleTokens = title.split(" ").filter((token) => token.length >= 2);
  if (!title) return 0;
  const majorCoverage = strongestCoverage([profile.major, profile.department].filter(Boolean), title, titleTokens);
  const skillsCoverage = strongestCoverage(profile.skills, title, titleTokens);
  const interestCoverage = strongestCoverage(
    [...profile.interestedFields, ...profile.careerInterests, ...profile.internshipExperiences],
    title,
    titleTokens,
  );
  return Math.round(majorCoverage * 50 + skillsCoverage * 30 + interestCoverage * 20);
}

export function prefilterJobsByTitle(
  jobs: JobPosting[],
  profile: StudentProfile,
  detailLimit: number,
): TitlePrefilterResult {
  const retainCount = Math.min(jobs.length, Math.max(1, Math.round(detailLimit)));
  const scored = jobs.map((job, index) => ({ job, index, score: scoreTitleRelevance(job, profile) }));
  scored.sort((left, right) => right.score - left.score || left.index - right.index);
  const retained = scored.slice(0, retainCount);
  const removed = scored.slice(retainCount);
  return {
    selected: retained.map(({ job }) => job),
    excluded: removed.map(({ job }) => job),
    scores: Object.fromEntries(scored.map(({ job, score }) => [job.id, score])),
    estimatedReductionPercent: jobs.length ? Math.round((removed.length / jobs.length) * 100) : 0,
  };
}
