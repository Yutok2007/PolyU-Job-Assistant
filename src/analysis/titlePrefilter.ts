import { normalize } from "./scoring";
import type { JobPosting, ProgrammeKnowledge, StudentProfile } from "../types";
import { programmeKnowledgeIsUsable, programmeKnowledgeMatchingTerms } from "../programmeKnowledge";
import { conceptSimilarity, type ConceptKind } from "./concepts";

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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsNormalizedPhrase(target: string, phrase: string): boolean {
  if (/\p{Script=Han}/u.test(phrase)) return target.includes(phrase);
  const pattern = escapeRegExp(phrase).replace(/ /g, "\\s+");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}+#])${pattern}(?=$|[^\\p{L}\\p{N}+#])`, "u").test(target);
}

function termCoverage(
  term: string,
  title: string,
  titleTokens: string[],
  semanticKinds?: readonly ConceptKind[],
): number {
  const normalizedTerm = normalize(term);
  if (!normalizedTerm) return 0;
  if (containsNormalizedPhrase(title, normalizedTerm)) return 1;
  const tokens = normalizedTerm.split(" ").filter((token) => token.length >= 2);
  const literalCoverage = tokens.length
    ? tokens.filter((token) => titleTokens.some((titleToken) => looseTokenMatch(token, titleToken))).length / tokens.length
    : 0;
  const semanticCoverage = semanticKinds?.length
    ? conceptSimilarity(term, title, semanticKinds)
    : 0;
  return Math.max(literalCoverage, semanticCoverage);
}

function strongestCoverage(
  terms: string[],
  title: string,
  titleTokens: string[],
  semanticKinds?: readonly ConceptKind[],
): number {
  return terms.reduce(
    (best, term) => Math.max(best, termCoverage(term, title, titleTokens, semanticKinds)),
    0,
  );
}

const MAJOR_RECALL_KINDS = ["major", "job-family"] as const satisfies readonly ConceptKind[];

function programmeTitleCoverage(
  knowledge: ProgrammeKnowledge | undefined,
  profile: StudentProfile,
  title: string,
  titleTokens: string[],
): number {
  if (!programmeKnowledgeIsUsable(knowledge, profile)) return 0;
  const relevantTerms = programmeKnowledgeMatchingTerms(knowledge);
  return strongestCoverage(relevantTerms, title, titleTokens, MAJOR_RECALL_KINDS);
}

export function scoreTitleRelevance(
  job: Pick<JobPosting, "title">,
  profile: StudentProfile,
  programmeKnowledge?: ProgrammeKnowledge,
): number {
  const title = normalize(job.title);
  const titleTokens = title.split(" ").filter((token) => token.length >= 2);
  if (!title) return 0;
  const profileMajorCoverage = strongestCoverage(
    [profile.major, profile.department].filter(Boolean),
    title,
    titleTokens,
    MAJOR_RECALL_KINDS,
  );
  const majorCoverage = Math.max(
    profileMajorCoverage,
    programmeTitleCoverage(programmeKnowledge, profile, title, titleTokens),
  );
  const skillsCoverage = strongestCoverage(profile.skills, title, titleTokens, ["skill"]);
  const interestCoverage = strongestCoverage(
    [...profile.interestedFields, ...profile.careerInterests, ...profile.internshipExperiences],
    title,
    titleTokens,
    ["major", "skill", "job-family"],
  );
  return Math.round(majorCoverage * 50 + skillsCoverage * 30 + interestCoverage * 20);
}

export function prefilterJobsByTitle(
  jobs: JobPosting[],
  profile: StudentProfile,
  detailLimit: number,
  programmeKnowledge?: ProgrammeKnowledge,
): TitlePrefilterResult {
  const retainCount = Math.min(jobs.length, Math.max(1, Math.round(detailLimit)));
  const scored = jobs.map((job, index) => ({
    job,
    index,
    score: scoreTitleRelevance(job, profile, programmeKnowledge),
  }));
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
