import type {
  JobPosting,
  ProgrammeKnowledge,
  RankedJob,
  RecommendationLevel,
  ScoreBreakdown,
  StudentProfile,
} from "../types";
import { programmeKnowledgeIsUsable, programmeKnowledgeMatchingTerms } from "../programmeKnowledge";
import {
  conceptSimilarity,
  type ConceptKind,
} from "./concepts";

export const SCORE_WEIGHTS: Record<keyof ScoreBreakdown, number> = {
  major: 0.4,
  skills: 0.3,
  interests: 0.15,
  location: 0.05,
  period: 0.1,
};

export const MAX_COMPANY_RANKING_ADJUSTMENT = 10;

export function companyRankingAdjustment(score?: number, confidence = 0): number {
  if (score === undefined || !Number.isFinite(score) || !Number.isFinite(confidence)) return 0;
  const boundedScore = Math.max(0, Math.min(100, score));
  const boundedConfidence = Math.max(0, Math.min(100, confidence));
  return Math.round(((boundedScore - 50) / 50) * MAX_COMPANY_RANKING_ADJUSTMENT * (boundedConfidence / 100));
}

export function calculateRankingScore(matchScore: number, companyScore?: number, companyConfidence = 0): number {
  return Math.max(0, Math.min(100, Math.round(matchScore + companyRankingAdjustment(companyScore, companyConfidence))));
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
].map((month, index) => [month, `${index + 1}月`, ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"][index] + "月"]);

export function normalize(value: string): string {
  return value
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}+#.]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function completeText(job: JobPosting): string {
  return normalize([
    job.title,
    job.company,
    job.description,
    job.requiredSkills.join(" "),
    job.preferredMajors.join(" "),
    job.location,
    job.internshipPeriod,
    job.postingDate || "",
    job.closingDate || "",
    job.startDate || "",
    job.endDate || "",
    job.workingHours || "",
  ].join(" "));
}

function phraseMatchStrength(
  phrase: string,
  target: string,
  semanticKinds?: readonly ConceptKind[],
): number {
  const normalizedPhrase = normalize(phrase);
  const normalizedTarget = normalize(target);
  if (!normalizedPhrase || !normalizedTarget) return 0;
  let literalStrength = 0;
  if (containsNormalizedPhrase(normalizedTarget, normalizedPhrase)) {
    literalStrength = 1;
  } else {
    const meaningfulTokens = normalizedPhrase.split(" ").filter((token) => token.length > 1);
    if (meaningfulTokens.length > 0 && meaningfulTokens.every(
      (token) => containsNormalizedPhrase(normalizedTarget, token),
    )) {
      literalStrength = 1;
    }
  }
  const semanticStrength = semanticKinds?.length
    ? conceptSimilarity(phrase, target, semanticKinds)
    : 0;
  return Math.max(literalStrength, semanticStrength);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsNormalizedPhrase(target: string, phrase: string): boolean {
  if (/\p{Script=Han}/u.test(phrase)) return target.includes(phrase);
  const pattern = escapeRegExp(phrase).replace(/ /g, "\\s+");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}+#])${pattern}(?=$|[^\\p{L}\\p{N}+#])`, "u").test(target);
}

function phraseCoverage(
  phrases: string[],
  target: string,
  semanticKinds?: readonly ConceptKind[],
): number {
  const cleaned = phrases.map(normalize).filter(Boolean);
  if (!cleaned.length) return 50;
  if (!target) return 50;
  const strength = phrases
    .filter((phrase) => normalize(phrase))
    .reduce((total, phrase) => total + phraseMatchStrength(phrase, target, semanticKinds), 0);
  return Math.round((strength / cleaned.length) * 100);
}

const MAJOR_RECALL_KINDS = ["major", "job-family"] as const satisfies readonly ConceptKind[];

function literalMajorScore(profileTerms: string[], target: string): number {
  const normalizedTerms = profileTerms.map(normalize).filter(Boolean);
  if (!normalizedTerms.length) return 50;
  if (normalizedTerms.some((term) => target.includes(term))) return 100;
  const tokens = normalizedTerms.flatMap((term) => term.split(" ")).filter((token) => token.length > 2);
  if (!tokens.length) return 50;
  return Math.round((tokens.filter((token) => target.includes(token)).length / tokens.length) * 100);
}

function programmeMajorRecallScore(
  knowledge: ProgrammeKnowledge | undefined,
  profile: StudentProfile,
  target: string,
): number {
  if (!programmeKnowledgeIsUsable(knowledge, profile)) return 0;
  const relevantTerms = programmeKnowledgeMatchingTerms(knowledge);
  if (!relevantTerms.length) return 0;
  return Math.round(Math.max(
    ...relevantTerms.map((term) => phraseMatchStrength(term, target, MAJOR_RECALL_KINDS)),
  ) * 100);
}

function majorScore(
  profile: StudentProfile,
  target: string,
  programmeKnowledge?: ProgrammeKnowledge,
): number {
  const profileTerms = [profile.major, profile.department].filter((term) => term.trim());
  const literalScore = literalMajorScore(profileTerms, target);
  const semanticScore = profileTerms.length
    ? Math.round(conceptSimilarity(profileTerms, target, MAJOR_RECALL_KINDS) * 100)
    : 50;
  const programmeScore = programmeMajorRecallScore(programmeKnowledge, profile, target);
  return Math.max(literalScore, semanticScore, programmeScore);
}

function periodScore(profilePeriod: string, jobPeriod: string, target: string): number {
  const requested = normalize(profilePeriod);
  if (!requested) return 50;
  const jobValue = normalize(`${jobPeriod} ${target}`);
  const requestedMonths = MONTHS.filter((aliases) => aliases.some((month) => requested.includes(month)));
  if (requestedMonths.length) {
    return Math.round(
      (requestedMonths.filter((aliases) => aliases.some((month) => jobValue.includes(month))).length / requestedMonths.length) * 100,
    );
  }
  if (!normalize(jobPeriod)) return 50;
  return jobValue.includes(requested) ? 100 : 0;
}

export function recommendationFor(score: number): RecommendationLevel {
  if (score >= 75) return "Highly Recommended";
  if (score >= 60) return "Recommended";
  if (score >= 45) return "Possible Match";
  return "Low Match";
}

export function calculateWeightedScore(breakdown: ScoreBreakdown): number {
  return Math.round(
    (Object.keys(SCORE_WEIGHTS) as (keyof ScoreBreakdown)[]).reduce(
      (total, key) => total + breakdown[key] * SCORE_WEIGHTS[key],
      0,
    ),
  );
}

function buildReasons(job: JobPosting, profile: StudentProfile, scores: ScoreBreakdown): string[] {
  const reasons: string[] = [];
  if (scores.major >= 70) reasons.push(`Strong relevance to ${profile.major || profile.department}`);
  if (scores.skills >= 60) {
    const target = completeText(job);
    const matched = profile.skills.filter(
      (skill) => phraseMatchStrength(skill, target, ["skill"]) > 0,
    );
    reasons.push(`Matches ${matched.slice(0, 3).join(", ") || "your technical skills"}`);
  }
  if (scores.interests >= 60) reasons.push("Aligns with your stated career interests");
  if (scores.location >= 70 && job.location) reasons.push(`Preferred location: ${job.location}`);
  if (scores.period >= 70 && job.internshipPeriod) reasons.push("Internship timing appears compatible");
  if (!reasons.length) reasons.push("Limited direct overlap was found in the available posting details");
  return reasons;
}

export function scoreJob(
  job: JobPosting,
  profile: StudentProfile,
  programmeKnowledge?: ProgrammeKnowledge,
): RankedJob {
  const target = completeText(job);
  const interests = [...profile.interestedFields, ...profile.careerInterests, ...profile.internshipExperiences];
  const breakdown: ScoreBreakdown = {
    major: majorScore(profile, target, programmeKnowledge),
    skills: phraseCoverage(profile.skills, target, ["skill"]),
    interests: phraseCoverage(interests, target, ["major", "skill", "job-family"]),
    location: phraseCoverage(profile.preferredLocations, normalize(job.location)),
    period: periodScore(profile.internshipPeriod, job.internshipPeriod, target),
  };
  const matchScore = calculateWeightedScore(breakdown);
  const technicalMatchScore = Math.round((breakdown.major + breakdown.skills) / 2);
  return {
    ...job,
    rank: 0,
    matchScore,
    rankingScore: matchScore,
    technicalMatchScore,
    recommendation: recommendationFor(matchScore),
    reasons: buildReasons(job, profile, breakdown),
    breakdown,
  };
}

export function rankJobs(
  jobs: JobPosting[],
  profile: StudentProfile,
  programmeKnowledge?: ProgrammeKnowledge,
): RankedJob[] {
  return jobs
    .map((job) => scoreJob(job, profile, programmeKnowledge))
    .sort((a, b) => b.rankingScore - a.rankingScore || b.matchScore - a.matchScore || a.title.localeCompare(b.title))
    .map((job, index) => ({ ...job, rank: index + 1 }));
}
