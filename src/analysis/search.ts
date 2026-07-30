import { calculateRankingScore, normalize } from "./scoring";
import type { RankedJob, StructuredSearchFilters } from "../types";
import { detectJobCategories } from "./jobCategories";

const MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
const MONTH_GROUPS = MONTH_NAMES.map((month, index) => [month, `${index + 1}月`, ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"][index] + "月"]);
const CJK_DOMAIN_TERMS = [
  "人工智能", "嵌入式系统", "嵌入式系統", "控制系统", "控制系統", "电力系统", "電力系統",
  "软件工程", "軟件工程", "軟體工程", "数据分析", "數據分析", "资料分析", "金融", "市场营销",
  "市場營銷", "人力资源", "人力資源", "机器人", "機械人", "机械人", "电子工程", "電子工程",
];
const LOCATION_GROUPS = [
  ["hong kong", "香港"], ["shenzhen", "深圳"], ["guangzhou", "广州", "廣州"],
  ["shanghai", "上海"], ["beijing", "北京"], ["singapore", "新加坡"], ["macau", "macao", "澳门", "澳門"],
];
const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "for", "from", "i", "in", "internship",
  "internships", "job", "jobs", "me", "my", "of", "opportunities", "or", "prefer", "related",
  "student", "the", "to", "with", "year", "find",
]);

export function parseQueryLocally(query: string): StructuredSearchFilters {
  const normalized = normalize(query);
  const wordKeywords = normalized.split(" ").filter(
    (word) => word.length > 2 && !/[\u3400-\u9fff]/u.test(word) && !STOP_WORDS.has(word) && !MONTH_NAMES.includes(word),
  );
  const cjkKeywords = CJK_DOMAIN_TERMS.filter((term) => normalized.includes(normalize(term)));
  const keywords = [...new Set([...wordKeywords, ...cjkKeywords])].slice(0, 12);
  const period = MONTH_GROUPS
    .filter((aliases) => aliases.some((alias) => normalized.includes(normalize(alias))))
    .map((aliases) => aliases.find((alias) => normalized.includes(normalize(alias))) || aliases[0])
    .join(" to ");
  const preferredLocations = LOCATION_GROUPS
    .filter((aliases) => aliases.some((alias) => normalized.includes(normalize(alias))))
    .map((aliases) => aliases.find((alias) => normalized.includes(normalize(alias))) || aliases[0]);
  return {
    keywords,
    preferredLocations,
    period,
    minimumScore: 0,
    reputableCompaniesPreferred: /reputable|well known|large company|leading company/.test(normalized),
    jobCategories: detectJobCategories(query),
  };
}

export function filterJobsForQuery(
  jobs: RankedJob[],
  filters: StructuredSearchFilters,
): RankedJob[] {
  const terms = filters.keywords.map(normalize).filter(Boolean);
  const locations = filters.preferredLocations.map(normalize).filter(Boolean);
  const normalizedPeriod = normalize(filters.period);
  const periodGroups = MONTH_GROUPS.filter((aliases) => aliases.some((alias) => normalizedPeriod.includes(normalize(alias))));
  return jobs
    .filter((job) => job.matchScore >= filters.minimumScore)
    .filter((job) => !filters.jobCategories.length || job.categories.some((category) => filters.jobCategories.includes(category)))
    .filter((job) => {
      if (!locations.length) return true;
      const location = normalize(job.location);
      return Boolean(location) && locations.some((preferred) => {
        if (location.includes(preferred) || preferred.includes(location)) return true;
        const aliases = LOCATION_GROUPS.find((group) => group.some((alias) => normalize(alias) === preferred));
        return aliases?.some((alias) => location.includes(normalize(alias))) ?? false;
      });
    })
    .filter((job) => {
      if (!periodGroups.length) return true;
      const periodText = normalize(`${job.internshipPeriod} ${job.description}`);
      return periodGroups.some((aliases) => aliases.some((alias) => periodText.includes(normalize(alias))));
    })
    .map((job) => {
      const haystack = normalize(`${job.title} ${job.company} ${job.description} ${job.location}`);
      const keywordMatches = terms.filter((term) => haystack.includes(term)).length;
      const queryBoost = terms.length ? Math.round((keywordMatches / terms.length) * 20) : 0;
      const reputationBoost = filters.reputableCompaniesPreferred && job.companyReputationScore !== undefined
        ? Math.round((Math.max(0, job.companyReputationScore - 50) / 10) * ((job.companyCredibilityConfidence || 0) / 100))
        : 0;
      const matchScore = Math.min(100, job.matchScore + queryBoost + reputationBoost);
      return {
        ...job,
        matchScore,
        rankingScore: calculateRankingScore(matchScore, job.companyReputationScore, job.companyCredibilityConfidence),
      };
    })
    .filter((job) => {
      if (!terms.length) return true;
      const haystack = normalize(`${job.title} ${job.company} ${job.description} ${job.location}`);
      return terms.some((term) => haystack.includes(term));
    })
    .sort((a, b) => b.rankingScore - a.rankingScore || b.matchScore - a.matchScore)
    .map((job, index) => ({ ...job, rank: index + 1 }));
}
