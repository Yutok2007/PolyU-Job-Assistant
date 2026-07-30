import {
  calculateRankingScore,
  calculateWeightedScore,
  normalize,
  recommendationFor,
} from "./scoring";
import type { AiJobResult, CompanyCredibilityResearch, RankedJob } from "../types";

export function applyAiJobResults(
  jobs: RankedJob[],
  results: AiJobResult[],
): RankedJob[] {
  const byId = new Map(results.map((result) => [result.id, result]));
  return jobs.map((job) => {
    const result = byId.get(job.id);
    if (!result) return job;
    const breakdown = { ...job.breakdown, ...result.breakdown };
    const matchScore = calculateWeightedScore(breakdown);
    const extracted = result.extractedJob;
    return {
      ...job,
      requiredSkills: extracted?.requiredSkills?.length ? extracted.requiredSkills : job.requiredSkills,
      preferredMajors: extracted?.preferredMajors?.length ? extracted.preferredMajors : job.preferredMajors,
      location: extracted?.location || job.location,
      internshipPeriod: extracted?.internshipPeriod || job.internshipPeriod,
      postingDate: extracted?.postingDate || job.postingDate,
      closingDate: extracted?.closingDate || job.closingDate,
      startDate: extracted?.startDate || job.startDate,
      endDate: extracted?.endDate || job.endDate,
      workingHours: extracted?.workingHours || job.workingHours,
      categories: job.categories.length ? job.categories : (extracted?.categories || []),
      breakdown,
      matchScore,
      rankingScore: calculateRankingScore(
        matchScore,
        job.companyReputationScore,
        job.companyCredibilityConfidence,
      ),
      technicalMatchScore: Math.round((breakdown.major + breakdown.skills) / 2),
      recommendation: recommendationFor(matchScore),
      reasons: result.matchingReasons?.length ? result.matchingReasons : job.reasons,
      missingSkills: result.missingSkills,
      aiExplanation: result.explanation,
      aiAnalysisComplete: true,
    };
  }).sort((a, b) => {
    const analysisOrder = Number(b.aiAnalysisComplete === true) - Number(a.aiAnalysisComplete === true);
    if (analysisOrder !== 0) return analysisOrder;
    if (a.aiAnalysisComplete !== true || b.aiAnalysisComplete !== true) return a.rank - b.rank;
    return b.rankingScore - a.rankingScore || b.matchScore - a.matchScore || a.title.localeCompare(b.title);
  })
    .map((job, index) => ({ ...job, rank: index + 1 }));
}

export function applyCompanyResearch(
  jobs: RankedJob[],
  result: CompanyCredibilityResearch,
): RankedJob[] {
  return jobs.map((job) => {
    if (job.aiAnalysisComplete !== true || normalize(job.company) !== result.normalizedCompany) return job;
    return {
      ...job,
      rankingScore: calculateRankingScore(job.matchScore, result.credibilityScore, result.confidence),
      companyReputationScore: result.credibilityScore,
      companyReputationExplanation: result.summary,
      companyCredibilityConfidence: result.confidence,
      companyProfileTier: result.tier,
      companyResearchSources: result.sources,
      companyResearchStatus: result.status,
      companyResearchProvider: result.provider,
      companyResearchAt: result.researchedAt,
      companyOfficialWebsite: result.officialWebsite,
      companyOfficialWebsiteConfidence: result.officialWebsiteConfidence,
      companyOfficialWebsiteReason: result.officialWebsiteReason,
      companyOfficialWebsiteStatus: result.officialWebsiteStatus,
    };
  }).sort((a, b) => {
    const analysisOrder = Number(b.aiAnalysisComplete === true) - Number(a.aiAnalysisComplete === true);
    if (analysisOrder !== 0) return analysisOrder;
    if (a.aiAnalysisComplete !== true || b.aiAnalysisComplete !== true) return a.rank - b.rank;
    return b.rankingScore - a.rankingScore || b.matchScore - a.matchScore || a.title.localeCompare(b.title);
  })
    .map((job, index) => ({ ...job, rank: index + 1 }));
}
